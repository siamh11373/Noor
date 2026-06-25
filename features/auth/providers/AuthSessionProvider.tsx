'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { AuthContext, type AuthContextValue } from '@/features/auth/providers/AuthContext'
import { createSupabaseBrowserClient } from '@/infrastructure/supabase/client'
import { isSupabaseConfigured } from '@/infrastructure/supabase/env'
import type { AuthUser, SerializedSalahState } from '@/shared/types'

function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email ?? '',
    emailConfirmedAt: user.email_confirmed_at ?? null,
  }
}

export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => createSupabaseBrowserClient(), [])
  const isConfigured = isSupabaseConfigured()
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    if (!client || !isConfigured) {
      setSession(null)
      setUser(null)
      setIsReady(true)
      return
    }

    let active = true

    function applySession(nextSession: Session | null) {
      if (!active) {
        return
      }

      const nextUser = nextSession?.user ?? null
      setSession(nextSession)
      setUser(nextUser?.email_confirmed_at ? toAuthUser(nextUser) : null)
      setIsReady(true)
    }

    client.auth.getSession().then(({ data }) => applySession(data.session))

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      applySession(nextSession)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [client, isConfigured])

  const signOut = useCallback(async () => {
    if (!client) {
      return
    }

    await client.auth.signOut()
    setSession(null)
    setUser(null)
  }, [client])

  const noop = useCallback(async () => undefined, [])
  const syncNow = useCallback(async (_state: SerializedSalahState) => false, [])

  const value = useMemo<AuthContextValue>(() => ({
    client,
    session,
    user,
    profile: null,
    isConfigured,
    isReady,
    signOut,
    setThemePreference: noop,
    refreshProfile: noop,
    refreshAccountability: noop,
    refreshCircles: noop,
    syncNow,
    retrySync: noop,
  }), [client, isConfigured, isReady, noop, session, signOut, syncNow, user])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
