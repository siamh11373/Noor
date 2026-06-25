import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const { isPublicAnonKey, validateProductionEnv } = require('./validate-production-env.cjs') as {
  isPublicAnonKey: (value: string) => boolean
  validateProductionEnv: (env: Record<string, string | undefined>) => void
}

function jwtWithRole(role: string) {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value))
      .toString('base64url')

  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role })}.signature`
}

describe('production environment validation', () => {
  it('accepts anon JWT keys and non-JWT publishable keys', () => {
    expect(isPublicAnonKey(jwtWithRole('anon'))).toBe(true)
    expect(isPublicAnonKey('sb_publishable_example_key_value')).toBe(true)
  })

  it('rejects service role JWT keys', () => {
    expect(isPublicAnonKey(jwtWithRole('service_role'))).toBe(false)
    expect(() =>
      validateProductionEnv({
        NOOR_VALIDATE_PRODUCTION_ENV: 'true',
        NEXT_PUBLIC_SUPABASE_URL: 'https://noor-test.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: jwtWithRole('service_role'),
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/)
  })

  it('does not gate local development unless explicitly requested', () => {
    expect(() =>
      validateProductionEnv({
        NODE_ENV: 'development',
      }),
    ).not.toThrow()
  })
})
