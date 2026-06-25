import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSiteUrl } from '@/infrastructure/supabase/env'

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL
const ORIGINAL_VERCEL_URL = process.env.VERCEL_URL

function setOptionalEnv(name: 'NEXT_PUBLIC_SITE_URL' | 'VERCEL_URL', value: string | undefined) {
  if (value === undefined) {
    delete process.env[name]
    return
  }

  process.env[name] = value
}

afterEach(() => {
  setOptionalEnv('NEXT_PUBLIC_SITE_URL', ORIGINAL_SITE_URL)
  setOptionalEnv('VERCEL_URL', ORIGINAL_VERCEL_URL)
  vi.unstubAllGlobals()
})

describe('getSiteUrl', () => {
  it('prefers the active browser origin for public auth redirects', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://letnoorin.com'
    vi.stubGlobal('window', { location: { origin: 'https://www.letnoorin.com' } })

    expect(getSiteUrl()).toBe('https://www.letnoorin.com')
  })

  it('normalizes an explicit site URL to its origin', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://www.letnoorin.com/'

    expect(getSiteUrl()).toBe('https://www.letnoorin.com')
  })

  it('normalizes Vercel fallback URLs to an HTTPS origin', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    process.env.VERCEL_URL = 'noor-preview.vercel.app'

    expect(getSiteUrl()).toBe('https://noor-preview.vercel.app')
  })
})
