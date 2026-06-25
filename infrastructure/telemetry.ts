type TelemetryValue = string | number | boolean | null | undefined
type TelemetryMetadata = Record<string, TelemetryValue>

const BLOCKED_KEY_PARTS = [
  'email',
  'token',
  'secret',
  'password',
  'state',
  'payload',
  'reflection',
  'note',
  'transcript',
  'food',
]

function telemetryEnabled() {
  const explicit = process.env.NEXT_PUBLIC_NOOR_LOCAL_TELEMETRY

  if (explicit === 'off') {
    return false
  }

  return process.env.NODE_ENV === 'development' || explicit === 'true' || process.env.NOOR_LOCAL_TELEMETRY === 'true'
}

function isBlockedKey(key: string) {
  const normalized = key.toLowerCase()
  return BLOCKED_KEY_PARTS.some(part => normalized.includes(part))
}

function sanitizeMetadata(metadata: TelemetryMetadata = {}) {
  const safe: TelemetryMetadata = {}

  for (const [key, value] of Object.entries(metadata)) {
    if (isBlockedKey(key) || value === undefined) {
      continue
    }

    if (typeof value === 'string') {
      safe[key] = value.includes('@') ? '[redacted]' : value.slice(0, 120)
      continue
    }

    if (typeof value === 'number') {
      safe[key] = Number.isFinite(value) ? value : null
      continue
    }

    safe[key] = value
  }

  return safe
}

function writeTelemetry(level: 'info' | 'warn', event: string, metadata?: TelemetryMetadata) {
  if (!telemetryEnabled()) {
    return
  }

  const entry = {
    event,
    at: new Date().toISOString(),
    ...sanitizeMetadata(metadata),
  }

  console[level]('[noor.telemetry]', entry)
}

export function telemetryInfo(event: string, metadata?: TelemetryMetadata) {
  writeTelemetry('info', event, metadata)
}

export function telemetryWarn(event: string, metadata?: TelemetryMetadata) {
  writeTelemetry('warn', event, metadata)
}

export function safeErrorCode(error: unknown) {
  if (!error || typeof error !== 'object') {
    return null
  }

  const record = error as Record<string, unknown>
  const code = record.code ?? record.status ?? record.name

  return typeof code === 'string' || typeof code === 'number' ? String(code).slice(0, 80) : null
}
