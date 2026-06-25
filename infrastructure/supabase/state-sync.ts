import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/infrastructure/supabase/database'
import { safeErrorCode, telemetryWarn } from '@/infrastructure/telemetry'
import type { SerializedSalahState } from '@/shared/types'

export type SyncUserStateStatus = 'accepted' | 'conflict' | 'retryable_error' | 'unauthenticated'

interface SyncUserStateResponsePayload {
  status?: unknown
  revision?: unknown
  current_revision?: unknown
  previous_revision?: unknown
  expected_revision?: unknown
  synced_at?: unknown
  updated_at?: unknown
  state?: unknown
  code?: unknown
}

export interface SyncUserStateResult {
  ok: boolean
  status: SyncUserStateStatus
  revision: number | null
  currentRevision: number | null
  previousRevision: number | null
  expectedRevision: number | null
  syncedAt: string | null
  remoteState: SerializedSalahState | null
  error: unknown
  retryable: boolean
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberOrNull(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function stringOrNull(value: unknown) {
  return typeof value === 'string' && value ? value : null
}

export function mapSyncUserStateResponse(
  payload: unknown,
  error: unknown = null
): SyncUserStateResult {
  if (error) {
    return {
      ok: false,
      status: 'retryable_error',
      revision: null,
      currentRevision: null,
      previousRevision: null,
      expectedRevision: null,
      syncedAt: null,
      remoteState: null,
      error,
      retryable: true,
    }
  }

  const response: SyncUserStateResponsePayload = isRecord(payload) ? payload : {}
  const rawStatus = typeof response.status === 'string' ? response.status : 'retryable_error'
  const status: SyncUserStateStatus =
    rawStatus === 'accepted' ||
    rawStatus === 'conflict' ||
    rawStatus === 'retryable_error' ||
    rawStatus === 'unauthenticated'
      ? rawStatus
      : 'retryable_error'

  const currentRevision = numberOrNull(response.current_revision)
  const revision = numberOrNull(response.revision) ?? currentRevision
  const remoteState = isRecord(response.state) ? (response.state as unknown as SerializedSalahState) : null

  return {
    ok: status === 'accepted',
    status,
    revision,
    currentRevision,
    previousRevision: numberOrNull(response.previous_revision),
    expectedRevision: numberOrNull(response.expected_revision),
    syncedAt: stringOrNull(response.synced_at) ?? stringOrNull(response.updated_at),
    remoteState,
    error: null,
    retryable: status === 'retryable_error',
  }
}

async function resolveExpectedRevision(
  client: SupabaseClient<Database>,
  userId: string,
  expectedRevision: number | undefined
): Promise<{ revision: number; error: unknown }> {
  if (typeof expectedRevision === 'number') {
    return { revision: expectedRevision, error: null }
  }

  const { data, error } = await client
    .from('user_state')
    .select('revision')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    return { revision: 0, error }
  }

  return { revision: data?.revision ?? 0, error: null }
}

export async function syncUserState(
  client: SupabaseClient<Database>,
  state: SerializedSalahState,
  userId: string,
  expectedRevision?: number
): Promise<SyncUserStateResult> {
  const { revision, error: revisionError } = await resolveExpectedRevision(client, userId, expectedRevision)

  if (revisionError) {
    return mapSyncUserStateResponse(null, revisionError)
  }

  const { data, error } = await client.rpc('sync_user_state', {
    p_state: state,
    p_expected_revision: revision,
  })

  if (error) {
    telemetryWarn('sync.rpc_failed', {
      errorCode: safeErrorCode(error),
      expectedRevision: revision,
    })
  }

  return mapSyncUserStateResponse(data, error)
}

export async function upsertUserStateAndSnapshot(
  client: SupabaseClient<Database>,
  state: SerializedSalahState,
  userId: string,
  expectedRevision?: number
) {
  return syncUserState(client, state, userId, expectedRevision)
}
