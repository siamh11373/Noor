import { describe, expect, it } from 'vitest'
import { mapSyncUserStateResponse } from '@/infrastructure/supabase/state-sync'
import { createDefaultDataState } from '@/store'

describe('mapSyncUserStateResponse', () => {
  it('maps accepted RPC payloads to a successful sync result', () => {
    const result = mapSyncUserStateResponse({
      status: 'accepted',
      revision: 3,
      current_revision: 3,
      previous_revision: 2,
      synced_at: '2026-06-25T12:00:00.000Z',
    })

    expect(result).toMatchObject({
      ok: true,
      status: 'accepted',
      revision: 3,
      currentRevision: 3,
      previousRevision: 2,
      syncedAt: '2026-06-25T12:00:00.000Z',
      retryable: false,
    })
  })

  it('preserves conflict revision and remote state details', () => {
    const remoteState = createDefaultDataState()
    const result = mapSyncUserStateResponse({
      status: 'conflict',
      expected_revision: 2,
      current_revision: 4,
      state: remoteState,
      updated_at: '2026-06-25T12:00:00.000Z',
    })

    expect(result.ok).toBe(false)
    expect(result.status).toBe('conflict')
    expect(result.expectedRevision).toBe(2)
    expect(result.currentRevision).toBe(4)
    expect(result.remoteState).toBe(remoteState)
    expect(result.retryable).toBe(false)
  })

  it('maps transport errors as retryable failures', () => {
    const error = new Error('network unavailable')
    const result = mapSyncUserStateResponse(null, error)

    expect(result.ok).toBe(false)
    expect(result.status).toBe('retryable_error')
    expect(result.error).toBe(error)
    expect(result.retryable).toBe(true)
  })
})
