'use client'

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Session, SupabaseClient, User } from '@supabase/supabase-js'
import { useShallow } from 'zustand/react/shallow'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { AuthContext, type AuthContextValue, type BrowserSupabaseClient } from '@/features/auth/providers/AuthContext'
import type { Theme } from '@/features/theme/lib/theme'
import { createSupabaseBrowserClient } from '@/infrastructure/supabase/client'
import type { Database } from '@/infrastructure/supabase/database'
import { isSupabaseConfigured } from '@/infrastructure/supabase/env'
import { loadCirclesBootstrap } from '@/features/circles/lib/circles-data'
import { parseMadhab } from '@/features/faith/lib/madhabs'
import { upsertUserStateAndSnapshot } from '@/infrastructure/supabase/state-sync'
import { safeErrorCode, telemetryInfo, telemetryWarn } from '@/infrastructure/telemetry'
import {
  clearLocalStateCache,
  createDefaultDataState,
  hasHandledLegacyImport,
  LEGACY_STORAGE_KEY,
  markLegacyImportHandled,
  normalizeSerializedState,
  readLocalStateCache,
  readLegacyPersistedState,
  serializeStoreData,
  useSalahStore,
  writeLocalStateCache,
} from '@/store'
import { mondayStr } from '@/store'
import type {
  AccentColor,
  AccountabilityInvite,
  AccountabilityPeer,
  AuthUser,
  Profile,
  SerializedSalahState,
} from '@/shared/types'

const SYNC_RETRY_DELAYS_MS = [2_000, 5_000, 15_000, 30_000]

type SyncSource = 'autosave' | 'manual' | 'retry' | 'online' | 'legacy_import'
type PendingSyncRetry = {
  state: SerializedSalahState
  userId: string
  reason: 'error' | 'stale' | 'conflict'
}
type PendingAutosave = {
  state: SerializedSalahState
  userId: string
  payload: string
}

function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email ?? '',
    emailConfirmedAt: user.email_confirmed_at ?? null,
  }
}

function displayNameForProfile(profile: Profile | null, user: User) {
  const fromProfile = profile?.display_name?.trim()
  if (fromProfile) {
    return fromProfile
  }

  const fromMetadata = typeof user.user_metadata.display_name === 'string'
    ? user.user_metadata.display_name.trim()
    : ''

  if (fromMetadata) {
    return fromMetadata
  }

  const email = user.email?.trim() ?? ''
  return email ? email.split('@')[0] : 'My Account'
}

async function loadProfile(client: SupabaseClient<Database>, user: User) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || null
  const displayName = displayNameForProfile(null, user)

  let { data: profile, error: profileError } = await client
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  if (profileError) {
    telemetryWarn('auth.profile_read_failed', { errorCode: safeErrorCode(profileError) })
    return null
  }

  if (!profile) {
    const { error: upsertError } = await client.from('profiles').upsert(
      {
        id: user.id,
        display_name: displayName,
        timezone,
      },
      { onConflict: 'id' }
    )

    if (upsertError) {
      telemetryWarn('auth.profile_write_failed', { errorCode: safeErrorCode(upsertError) })
      return null
    }

    const inserted = await client
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()
    if (inserted.error) {
      telemetryWarn('auth.profile_read_failed', { errorCode: safeErrorCode(inserted.error) })
    }
    profile = inserted.data ?? null
  } else if ((!profile.display_name || !profile.timezone) && (displayName || timezone)) {
    const patched = await client
      .from('profiles')
      .update({
        display_name: profile.display_name ?? displayName,
        timezone: profile.timezone ?? timezone,
      })
      .eq('id', user.id)
      .select('*')
      .maybeSingle()

    if (patched.error) {
      telemetryWarn('auth.profile_write_failed', { errorCode: safeErrorCode(patched.error) })
    }
    profile = patched.data ?? profile
  }

  return profile
}

async function loadAccountabilityData(client: SupabaseClient<Database>, userId: string) {
  const [{ data: invites }, { data: connections }] = await Promise.all([
    client
      .from('accountability_invites')
      .select('*')
      .eq('created_by', userId)
      .eq('status', 'active')
      .order('created_at', { ascending: false }),
    client
      .from('accountability_connections')
      .select('peer_user_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ])

  const peerIds = Array.from(new Set((connections ?? []).map(connection => connection.peer_user_id)))

  if (peerIds.length === 0) {
    return {
      pendingInvites: (invites ?? []) as AccountabilityInvite[],
      peers: [] as AccountabilityPeer[],
    }
  }

  const weekStart = mondayStr()

  const [{ data: profiles }, { data: snapshots }] = await Promise.all([
    client.from('profiles').select('*').in('id', peerIds),
    client
      .from('weekly_score_snapshots')
      .select('*')
      .in('user_id', peerIds)
      .eq('week_start', weekStart),
  ])

  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]))
  const snapshotMap = new Map((snapshots ?? []).map(snapshot => [snapshot.user_id, snapshot]))

  const peers = (connections ?? []).map(connection => {
    const profile = profileMap.get(connection.peer_user_id)
    const snapshot = snapshotMap.get(connection.peer_user_id)

    const profileRow = profile as (typeof profile & { avatar_url?: string | null; accent_color?: string | null }) | undefined
    return {
      id: connection.peer_user_id,
      displayName: profile?.display_name?.trim() || 'Accountability partner',
      avatarUrl: profileRow?.avatar_url ?? null,
      accentColor: (profileRow?.accent_color ?? null) as AccentColor | null,
      score: snapshot?.total_score ?? null,
      trendDelta: snapshot?.trend_delta ?? 0,
      pillarScores: snapshot?.pillar_scores ?? null,
      connectedAt: connection.created_at,
    }
  })

  return {
    pendingInvites: (invites ?? []) as AccountabilityInvite[],
    peers,
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => createSupabaseBrowserClient(), [])
  const isConfigured = isSupabaseConfigured()
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isReady, setIsReady] = useState(false)
  const [pendingImportState, setPendingImportState] = useState<SerializedSalahState | null>(null)
  const [importBusy, setImportBusy] = useState(false)
  const bootIdRef = useRef(0)
  const lastSyncedPayloadRef = useRef<string | null>(null)
  const cloudRevisionRef = useRef<number | undefined>(0)
  const retryTimerRef = useRef<number | ReturnType<typeof setTimeout> | null>(null)
  const syncRetryAttemptRef = useRef(0)
  const pendingSyncRetryRef = useRef<PendingSyncRetry | null>(null)
  const pendingAutosaveRef = useRef<PendingAutosave | null>(null)
  const syncStateRef = useRef<(state: SerializedSalahState, userId: string, source?: SyncSource) => Promise<boolean>>(
    async () => false
  )

  const serializableState = useSalahStore(useShallow(state => ({
    dailyLogs: state.dailyLogs,
    weeklyRecords: state.weeklyRecords,
    calendarTasks: state.calendarTasks,
    taskMonthNotes: state.taskMonthNotes,
    foodLog: state.foodLog,
    personalRecords: state.personalRecords,
    savingsGoals: state.savingsGoals,
    settings: state.settings,
  })))
  const authStatus = useSalahStore(state => state.authStatus)
  const cloudSyncStatus = useSalahStore(state => state.cloudSyncStatus)
  const dataHydrated = useSalahStore(state => state.dataHydrated)
  const setAccountabilityData = useSalahStore(state => state.setAccountabilityData)
  const setCirclesData = useSalahStore(state => state.setCirclesData)
  const setAuthStatus = useSalahStore(state => state.setAuthStatus)
  const setCloudSyncStatus = useSalahStore(state => state.setCloudSyncStatus)
  const setCurrentProfile = useSalahStore(state => state.setCurrentProfile)
  const setDataHydrated = useSalahStore(state => state.setDataHydrated)
  const setEmailVerificationStatus = useSalahStore(state => state.setEmailVerificationStatus)
  const setHasImportedLocalData = useSalahStore(state => state.setHasImportedLocalData)
  const setLastSyncedAt = useSalahStore(state => state.setLastSyncedAt)
  const setOnboardingStatus = useSalahStore(state => state.setOnboardingStatus)
  const setOnboardingStep = useSalahStore(state => state.setOnboardingStep)
  const seedOnboardingDraft = useSalahStore(state => state.seedOnboardingDraft)
  const resetOnboardingDraft = useSalahStore(state => state.resetOnboardingDraft)
  const hydrateFromCloud = useSalahStore(state => state.hydrateFromCloud)
  const resetStore = useSalahStore(state => state.resetStore)

  const refreshAccountability = useCallback(async () => {
    if (!client || !session?.user?.email_confirmed_at) {
      setAccountabilityData({ pendingInvites: [], peers: [] })
      return
    }

    const accountability = await loadAccountabilityData(client, session.user.id)
    setAccountabilityData(accountability)
  }, [client, session?.user, setAccountabilityData])

  const refreshCircles = useCallback(async () => {
    if (!client || !session?.user?.email_confirmed_at) {
      setCirclesData({ circles: [], circleMembers: {}, pendingCircleInvites: [], activeCircleId: null })
      return
    }

    const payload = await loadCirclesBootstrap(client, session.user.id)
    setCirclesData(payload)
  }, [client, session?.user, setCirclesData])

  const refreshProfile = useCallback(async () => {
    if (!client || !session?.user?.email_confirmed_at) {
      return
    }

    const nextProfile = await loadProfile(client, session.user)
    setProfile(nextProfile)
    setCurrentProfile(nextProfile)
  }, [client, session?.user, setCurrentProfile])

  const setThemePreference = useCallback(async (theme: Theme) => {
    if (!client || !session?.user?.email_confirmed_at) {
      return
    }

    const optimisticProfile = profile
      ? { ...profile, theme_preference: theme }
      : profile

    if (optimisticProfile) {
      setProfile(optimisticProfile)
      setCurrentProfile(optimisticProfile)
    }

    const { data } = await client
      .from('profiles')
      .update({ theme_preference: theme })
      .eq('id', session.user.id)
      .select('*')
      .maybeSingle()

    if (data) {
      setProfile(data)
      setCurrentProfile(data)
    }
  }, [client, profile, session?.user, setCurrentProfile])

  const clearScheduledSyncRetry = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current)
      retryTimerRef.current = null
    }
  }, [])

  const scheduleSyncRetry = useCallback((state: SerializedSalahState, userId: string, reason: PendingSyncRetry['reason']) => {
    pendingSyncRetryRef.current = { state, userId, reason }

    if (reason === 'conflict') {
      return
    }

    clearScheduledSyncRetry()

    if (typeof window === 'undefined') {
      return
    }

    const delay = SYNC_RETRY_DELAYS_MS[Math.min(syncRetryAttemptRef.current, SYNC_RETRY_DELAYS_MS.length - 1)]
    syncRetryAttemptRef.current += 1
    telemetryInfo('sync.retry_scheduled', {
      reason,
      delayMs: delay,
      attempt: syncRetryAttemptRef.current,
    })

    retryTimerRef.current = window.setTimeout(() => {
      retryTimerRef.current = null
      const pending = pendingSyncRetryRef.current

      if (!pending) {
        return
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus(pending.reason === 'stale' ? 'stale' : 'error')
        scheduleSyncRetry(pending.state, pending.userId, pending.reason)
        return
      }

      void syncStateRef.current(pending.state, pending.userId, 'retry')
    }, delay) as unknown as number
  }, [clearScheduledSyncRetry, setCloudSyncStatus])

  const syncState = useCallback(async (state: SerializedSalahState, userId: string, source: SyncSource = 'autosave') => {
    if (!client) {
      return false
    }

    const startedAt = Date.now()
    telemetryInfo('sync.attempt', {
      source,
      attempt: syncRetryAttemptRef.current,
      expectedRevisionKnown: typeof cloudRevisionRef.current === 'number',
      online: typeof navigator === 'undefined' ? null : navigator.onLine,
    })

    const sync = await upsertUserStateAndSnapshot(client, state, userId, cloudRevisionRef.current)
    const durationMs = Date.now() - startedAt

    if (!sync.ok) {
      pendingSyncRetryRef.current = {
        state,
        userId,
        reason: sync.status === 'conflict' ? 'conflict' : 'error',
      }

      if (sync.status === 'conflict') {
        cloudRevisionRef.current = sync.currentRevision ?? sync.revision ?? cloudRevisionRef.current
        setCloudSyncStatus('conflict')
        telemetryWarn('sync.conflict', {
          source,
          durationMs,
          currentRevision: sync.currentRevision,
          expectedRevision: sync.expectedRevision,
        })
        scheduleSyncRetry(state, userId, 'conflict')
        return false
      }

      setCloudSyncStatus('error')
      telemetryWarn('sync.failed', {
        source,
        status: sync.status,
        retryable: sync.retryable,
        durationMs,
        errorCode: safeErrorCode(sync.error),
      })

      if (sync.retryable) {
        scheduleSyncRetry(state, userId, 'error')
      }

      return false
    }

    clearScheduledSyncRetry()
    pendingSyncRetryRef.current = null
    syncRetryAttemptRef.current = 0
    cloudRevisionRef.current = sync.revision ?? cloudRevisionRef.current
    setCloudSyncStatus('synced')
    setLastSyncedAt(sync.syncedAt)
    const syncedPayload = JSON.stringify(state)
    lastSyncedPayloadRef.current = syncedPayload
    if (pendingAutosaveRef.current?.payload === syncedPayload) {
      pendingAutosaveRef.current = null
    }
    writeLocalStateCache(state)
    telemetryInfo('sync.succeeded', {
      source,
      durationMs,
      revision: cloudRevisionRef.current ?? null,
    })
    return true
  }, [clearScheduledSyncRetry, client, scheduleSyncRetry, setCloudSyncStatus, setLastSyncedAt])

  syncStateRef.current = syncState

  const bootstrapSession = useCallback(async (nextSession: Session | null) => {
    const runId = ++bootIdRef.current
    const sessionUser = nextSession?.user ?? null
    const startedAt = Date.now()

    if (!client || !sessionUser || !sessionUser.email_confirmed_at) {
      clearScheduledSyncRetry()
      pendingSyncRetryRef.current = null
      pendingAutosaveRef.current = null
      syncRetryAttemptRef.current = 0
      resetStore()
      setSession(nextSession)
      setUser(sessionUser && sessionUser.email_confirmed_at ? toAuthUser(sessionUser) : null)
      setProfile(null)
      setAuthStatus('unauthenticated')
      setEmailVerificationStatus(sessionUser ? 'unverified' : 'unverified')
      setCurrentProfile(null)
      setAccountabilityData({ pendingInvites: [], peers: [] })
      setCirclesData({ circles: [], circleMembers: {}, pendingCircleInvites: [], activeCircleId: null })
      setCloudSyncStatus('idle')
      setOnboardingStatus('loading')
      setOnboardingStep(0)
      setLastSyncedAt(null)
      setDataHydrated(true)
      setHasImportedLocalData(false)
      resetOnboardingDraft()
      lastSyncedPayloadRef.current = null
      cloudRevisionRef.current = 0
      telemetryInfo('auth.bootstrap_hydrated', {
        authenticated: false,
        durationMs: Date.now() - startedAt,
        source: 'none',
      })
      startTransition(() => setIsReady(true))
      return
    }

    telemetryInfo('auth.bootstrap_started', { authenticated: true })
    setAuthStatus('loading')
    startTransition(() => {
      setSession(nextSession)
      setUser(toAuthUser(sessionUser))
      setIsReady(false)
    })

    const nextProfile = await loadProfile(client, sessionUser)
    const { data: remoteStateRow, error: remoteStateError } = await client
      .from('user_state')
      .select('*')
      .eq('user_id', sessionUser.id)
      .maybeSingle()

    if (runId !== bootIdRef.current) {
      return
    }

    const cachedState = remoteStateError ? readLocalStateCache() : null
    const stateSource = remoteStateError
      ? cachedState
        ? 'local_cache'
        : 'defaults'
      : remoteStateRow
      ? 'cloud'
      : 'defaults'
    const remoteState = remoteStateError ? cachedState : remoteStateRow?.state ?? null
    const normalizedState = normalizeSerializedState(remoteState ?? createDefaultDataState())

    if (remoteStateError) {
      telemetryWarn('auth.bootstrap_state_read_failed', {
        errorCode: safeErrorCode(remoteStateError),
        cacheHit: Boolean(cachedState),
        durationMs: Date.now() - startedAt,
      })
    }

    // Signup writes the user's selected madhab into raw_user_meta_data. If there's
    // no cloud user_state yet (new user, pre-onboarding) AND onboarding isn't complete,
    // carry that choice into the onboarding draft so they don't have to re-select it.
    if (!remoteStateRow && !normalizedState.settings.onboardingComplete) {
      const metadataMadhab = sessionUser.user_metadata?.madhab
      if (metadataMadhab !== undefined) {
        normalizedState.settings.madhab = parseMadhab(metadataMadhab, normalizedState.settings.madhab)
      }
    }

    setProfile(nextProfile)
    setCurrentProfile(nextProfile)
    hydrateFromCloud(normalizedState)
    seedOnboardingDraft({ profile: nextProfile, settings: normalizedState.settings })
    const payload = serializeStoreData(normalizedState)
    lastSyncedPayloadRef.current = JSON.stringify(payload)
    cloudRevisionRef.current = remoteStateError ? 0 : remoteStateRow?.revision ?? 0
    writeLocalStateCache(payload)

    const importAlreadyHandled = hasHandledLegacyImport(sessionUser.id)
    const legacyState = !remoteStateError && !remoteStateRow && !importAlreadyHandled ? readLegacyPersistedState() : null

    setAuthStatus('authenticated')
    setEmailVerificationStatus('verified')
    setCloudSyncStatus(remoteStateError ? (cachedState ? 'stale' : 'error') : remoteStateRow ? 'synced' : 'idle')
    setOnboardingStatus(normalizedState.settings.onboardingComplete ? 'complete' : 'required')
    setOnboardingStep(0)
    setLastSyncedAt(remoteStateError ? null : remoteStateRow?.updated_at ?? null)
    setHasImportedLocalData(importAlreadyHandled)
    pendingSyncRetryRef.current = remoteStateError && cachedState
      ? { state: payload, userId: sessionUser.id, reason: 'stale' }
      : null
    syncRetryAttemptRef.current = 0
    telemetryInfo('auth.bootstrap_hydrated', {
      authenticated: true,
      source: stateSource,
      stale: Boolean(remoteStateError && cachedState),
      durationMs: Date.now() - startedAt,
    })

    const [accountability, circlesPayload] = await Promise.all([
      loadAccountabilityData(client, sessionUser.id),
      loadCirclesBootstrap(client, sessionUser.id),
    ])

    if (runId !== bootIdRef.current) {
      return
    }

    setAccountabilityData(accountability)
    setCirclesData(circlesPayload)
    setPendingImportState(legacyState)
    startTransition(() => setIsReady(true))
  }, [
    clearScheduledSyncRetry,
    client,
    hydrateFromCloud,
    resetStore,
    resetOnboardingDraft,
    setAccountabilityData,
    setCirclesData,
    setAuthStatus,
    setCloudSyncStatus,
    setCurrentProfile,
    setDataHydrated,
    setEmailVerificationStatus,
    setHasImportedLocalData,
    setLastSyncedAt,
    setOnboardingStatus,
    setOnboardingStep,
    seedOnboardingDraft,
  ])

  const signOut = useCallback(async () => {
    if (!client) {
      return
    }

    await client.auth.signOut()
    clearScheduledSyncRetry()
    pendingSyncRetryRef.current = null
    pendingAutosaveRef.current = null
    syncRetryAttemptRef.current = 0
    // SECURITY FIX: clear all cached user state from localStorage on sign out.
    // Without this, sensitive prayer/fitness/family data persists on shared or public devices
    // and is accessible to the next person who opens the browser.
    clearLocalStateCache()
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY)
    }
    resetStore()
    setPendingImportState(null)
    setSession(null)
    setUser(null)
    setProfile(null)
    setEmailVerificationStatus('unverified')
    setOnboardingStatus('loading')
    setOnboardingStep(0)
    resetOnboardingDraft()
    setIsReady(true)
  }, [clearScheduledSyncRetry, client, resetOnboardingDraft, resetStore, setEmailVerificationStatus, setOnboardingStatus, setOnboardingStep])

  const handleImport = useCallback(async () => {
    if (!client || !session?.user || !pendingImportState) {
      return
    }

    setImportBusy(true)
    hydrateFromCloud(pendingImportState)
    const ok = await syncState(pendingImportState, session.user.id, 'legacy_import')

    if (ok) {
      markLegacyImportHandled(session.user.id)
      setHasImportedLocalData(true)
      setPendingImportState(null)
    }

    setImportBusy(false)
  }, [client, hydrateFromCloud, pendingImportState, session?.user, setHasImportedLocalData, syncState])

  const handleStartFresh = useCallback(() => {
    if (!session?.user) {
      return
    }

    markLegacyImportHandled(session.user.id)
    setPendingImportState(null)
    lastSyncedPayloadRef.current = null
    cloudRevisionRef.current = 0
    pendingSyncRetryRef.current = null
    pendingAutosaveRef.current = null
    syncRetryAttemptRef.current = 0
    clearScheduledSyncRetry()
  }, [clearScheduledSyncRetry, session?.user])

  const syncNow = useCallback(async (state: SerializedSalahState) => {
    if (!session?.user) {
      return false
    }

    return syncState(state, session.user.id, 'manual')
  }, [session?.user, syncState])

  const retrySync = useCallback(async () => {
    if (!client || !session?.user || authStatus !== 'authenticated') {
      return
    }

    clearScheduledSyncRetry()
    const pending = pendingSyncRetryRef.current
    const state = pending?.userId === session.user.id
      ? pending.state
      : serializeStoreData(useSalahStore.getState())

    writeLocalStateCache(state)
    setCloudSyncStatus('syncing')
    await syncState(state, session.user.id, 'manual')
  }, [authStatus, clearScheduledSyncRetry, client, session?.user, setCloudSyncStatus, syncState])

  useEffect(() => {
    if (!client || !isConfigured) {
      setAuthStatus('unauthenticated')
      setEmailVerificationStatus('unverified')
      setOnboardingStatus('loading')
      setDataHydrated(true)
      setIsReady(true)
      return
    }

    let active = true

    client.auth.getSession().then(({ data }) => {
      if (!active) {
        return
      }

      void bootstrapSession(data.session)
    })

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      void bootstrapSession(nextSession)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [bootstrapSession, client, isConfigured, setAuthStatus, setDataHydrated, setEmailVerificationStatus, setOnboardingStatus])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const handleOnline = () => {
      const pending = pendingSyncRetryRef.current

      if (!pending || pending.userId !== session?.user?.id) {
        return
      }

      clearScheduledSyncRetry()
      setCloudSyncStatus('syncing')
      void syncState(pending.state, pending.userId, 'online')
    }

    window.addEventListener('online', handleOnline)

    return () => {
      window.removeEventListener('online', handleOnline)
    }
  }, [clearScheduledSyncRetry, session?.user?.id, setCloudSyncStatus, syncState])

  useEffect(() => {
    return () => {
      clearScheduledSyncRetry()
      const pending = pendingAutosaveRef.current
      if (pending) {
        void syncStateRef.current(pending.state, pending.userId, 'autosave')
      }
    }
  }, [clearScheduledSyncRetry])

  useEffect(() => {
    if (!client || !session?.user || authStatus !== 'authenticated' || !dataHydrated || pendingImportState) {
      return
    }

    const state = serializeStoreData(serializableState)
    const payload = JSON.stringify(state)
    writeLocalStateCache(state)

    if (cloudSyncStatus === 'conflict') {
      pendingSyncRetryRef.current = { state, userId: session.user.id, reason: 'conflict' }
      pendingAutosaveRef.current = { state, userId: session.user.id, payload }
      return
    }

    if (payload === lastSyncedPayloadRef.current) {
      pendingAutosaveRef.current = null
      return
    }

    pendingAutosaveRef.current = { state, userId: session.user.id, payload }
    setCloudSyncStatus('syncing')

    const timer = window.setTimeout(() => {
      void syncState(state, session.user.id, 'autosave')
    }, 900)

    return () => {
      window.clearTimeout(timer)
    }
  }, [authStatus, client, cloudSyncStatus, dataHydrated, pendingImportState, serializableState, session?.user, setCloudSyncStatus, syncState])

  const value = useMemo<AuthContextValue>(() => ({
    client,
    session,
    user,
    profile,
    isConfigured,
    isReady,
    signOut,
    setThemePreference,
    refreshProfile,
    refreshAccountability,
    refreshCircles,
    syncNow,
    retrySync,
  }), [client, isConfigured, isReady, profile, refreshAccountability, refreshCircles, refreshProfile, retrySync, session, setThemePreference, signOut, syncNow, user])

  return (
    <AuthContext.Provider value={value}>
      {children}
      <Dialog open={Boolean(pendingImportState)} onOpenChange={() => undefined}>
        <DialogContent className="w-[min(92vw,540px)]">
          <DialogHeader>
            <DialogTitle>Import your local Noor data?</DialogTitle>
            <DialogDescription>
              I found an older local-only copy of your logs on this browser. Import it once to save your prayers,
              goals, fitness logs, food logs, savings progress, and settings into your account.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-[13px] text-ink-secondary">
            Your accountability circle shares score, trend, and pillar scores. Private journal data stays private to your account.
          </div>

          <DialogFooter>
            <button onClick={handleStartFresh} className="btn-secondary" disabled={importBusy}>
              Start fresh
            </button>
            <button onClick={() => void handleImport()} className="btn-primary" disabled={importBusy}>
              {importBusy ? 'Importing...' : 'Import local data'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthContext.Provider>
  )
}

export { useAuth } from '@/features/auth/providers/AuthContext'
