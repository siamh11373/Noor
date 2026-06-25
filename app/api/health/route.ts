import { NextResponse } from 'next/server'
import { isSupabaseConfigured } from '@/infrastructure/supabase/env'

export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json({
    ok: true,
    service: 'noor-web',
    supabaseConfigured: isSupabaseConfigured(),
    timestamp: new Date().toISOString(),
  })
}
