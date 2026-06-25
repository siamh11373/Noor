import type { AccentColor, PillarScores, SerializedSalahState } from '@/shared/types'
import type { Theme } from '@/features/theme/lib/theme'

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          timezone: string | null
          theme_preference: Theme | null
          avatar_url: string | null
          accent_color: AccentColor | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          timezone?: string | null
          theme_preference?: Theme | null
          avatar_url?: string | null
          accent_color?: AccentColor | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          display_name?: string | null
          timezone?: string | null
          theme_preference?: Theme | null
          avatar_url?: string | null
          accent_color?: AccentColor | null
          updated_at?: string
        }
        Relationships: []
      }
      user_state: {
        Row: {
          user_id: string
          state: SerializedSalahState
          schema_version: number
          revision: number
          updated_at: string
        }
        Insert: {
          user_id: string
          state: SerializedSalahState
          schema_version?: number
          revision?: number
          updated_at?: string
        }
        Update: {
          state?: SerializedSalahState
          schema_version?: number
          revision?: number
          updated_at?: string
        }
        Relationships: []
      }
      weekly_score_snapshots: {
        Row: {
          user_id: string
          week_start: string
          total_score: number
          trend_delta: number
          pillar_scores: PillarScores
          updated_at: string
        }
        Insert: {
          user_id: string
          week_start: string
          total_score: number
          trend_delta: number
          pillar_scores: PillarScores
          updated_at?: string
        }
        Update: {
          total_score?: number
          trend_delta?: number
          pillar_scores?: PillarScores
          updated_at?: string
        }
        Relationships: []
      }
      accountability_invites: {
        Row: {
          id: string
          created_by: string
          code: string
          status: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at: string
          accepted_by: string | null
          accepted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          created_by: string
          code: string
          status?: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at: string
          accepted_by?: string | null
          accepted_at?: string | null
          created_at?: string
        }
        Update: {
          status?: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at?: string
          accepted_by?: string | null
          accepted_at?: string | null
        }
        Relationships: []
      }
      accountability_connections: {
        Row: {
          id: string
          user_id: string
          peer_user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          peer_user_id: string
          created_at?: string
        }
        Update: {
          created_at?: string
        }
        Relationships: []
      }
      circles: {
        Row: {
          id: string
          name: string
          created_by: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          created_by: string
          created_at?: string
        }
        Update: {
          name?: string
        }
        Relationships: []
      }
      circle_members: {
        Row: {
          circle_id: string
          user_id: string
          joined_at: string
        }
        Insert: {
          circle_id: string
          user_id: string
          joined_at?: string
        }
        Update: {
          joined_at?: string
        }
        Relationships: []
      }
      circle_invites: {
        Row: {
          id: string
          circle_id: string
          created_by: string
          code: string
          status: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at: string
          accepted_by: string | null
          accepted_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          circle_id: string
          created_by: string
          code: string
          status?: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at: string
          accepted_by?: string | null
          accepted_at?: string | null
          created_at?: string
        }
        Update: {
          status?: 'active' | 'accepted' | 'expired' | 'revoked'
          expires_at?: string
          accepted_by?: string | null
          accepted_at?: string | null
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      accept_accountability_invite: {
        Args: { invite_code: string }
        Returns: Json
      }
      create_accountability_invite: {
        Args: { expires_in_hours?: number }
        Returns: Json
      }
      sync_user_state: {
        Args: { p_state: SerializedSalahState; p_expected_revision: number }
        Returns: Json
      }
      remove_accountability_connection: {
        Args: { peer_id: string }
        Returns: Json
      }
      create_circle: {
        Args: { p_name: string }
        Returns: Json
      }
      create_circle_invite: {
        Args: { p_circle_id: string; expires_in_hours?: number }
        Returns: Json
      }
      accept_circle_invite: {
        Args: { invite_code: string }
        Returns: Json
      }
      leave_circle: {
        Args: { p_circle_id: string }
        Returns: Json
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
