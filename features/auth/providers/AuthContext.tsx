'use client'

import { createContext, useContext } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import type { Theme } from '@/features/theme/lib/theme'
import type { Database } from '@/infrastructure/supabase/database'
import type { AuthUser, Profile, SerializedSalahState } from '@/shared/types'

export type BrowserSupabaseClient = SupabaseClient<Database> | null

export interface AuthContextValue {
  client: BrowserSupabaseClient
  session: Session | null
  user: AuthUser | null
  profile: Profile | null
  isConfigured: boolean
  isReady: boolean
  signOut: () => Promise<void>
  setThemePreference: (theme: Theme) => Promise<void>
  refreshProfile: () => Promise<void>
  refreshAccountability: () => Promise<void>
  refreshCircles: () => Promise<void>
  syncNow: (state: SerializedSalahState) => Promise<boolean>
  retrySync: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an auth provider')
  }

  return context
}
