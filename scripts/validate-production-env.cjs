const REQUIRED_SUPABASE_ENV = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']

function read(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

function isValidHttpUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function isPlaceholder(value) {
  return /your-|example|changeme|replace-me|supabase-url|anon-key/i.test(value)
}

function decodeJwtPayload(value) {
  const parts = value.split('.')
  if (parts.length !== 3 || !parts[1]) {
    return null
  }

  try {
    const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    const parsed = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'))
    return typeof parsed === 'object' && parsed !== null ? parsed : null
  } catch {
    return null
  }
}

function isPublicAnonKey(value) {
  const payload = decodeJwtPayload(value)
  const role = typeof payload?.role === 'string' ? payload.role : null
  return role === null || role === 'anon'
}

function shouldValidateProductionEnv(env = process.env) {
  if (env.NOOR_VALIDATE_PRODUCTION_ENV === 'true') {
    return true
  }

  return env.VERCEL === '1' && env.VERCEL_ENV !== 'development'
}

function validateProductionEnv(env = process.env) {
  if (!shouldValidateProductionEnv(env)) {
    return
  }

  const failures = []
  const supabaseUrl = read(env.NEXT_PUBLIC_SUPABASE_URL)
  const anonKey = read(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

  if (!supabaseUrl || !isValidHttpUrl(supabaseUrl) || isPlaceholder(supabaseUrl)) {
    failures.push('NEXT_PUBLIC_SUPABASE_URL')
  }

  if (!anonKey || isPlaceholder(anonKey) || !isPublicAnonKey(anonKey)) {
    failures.push('NEXT_PUBLIC_SUPABASE_ANON_KEY')
  }

  if (failures.length > 0) {
    throw new Error(
      [
        `Missing or invalid production Supabase environment values: ${failures.join(', ')}`,
        `Set ${REQUIRED_SUPABASE_ENV.join(' and ')} before deploying production builds.`,
        'Local development builds are not gated unless NOOR_VALIDATE_PRODUCTION_ENV=true is set.',
      ].join('\n')
    )
  }
}

if (require.main === module) {
  validateProductionEnv()
}

module.exports = {
  REQUIRED_SUPABASE_ENV,
  isPublicAnonKey,
  shouldValidateProductionEnv,
  validateProductionEnv,
}
