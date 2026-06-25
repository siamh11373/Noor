const PENDING_VERIFICATION_EMAIL_KEY = 'noor-pending-verification-email'

export function readPendingVerificationEmail(): string {
  if (typeof window === 'undefined') return ''
  return window.localStorage.getItem(PENDING_VERIFICATION_EMAIL_KEY) ?? ''
}

export function writePendingVerificationEmail(email: string) {
  if (typeof window === 'undefined') return
  const trimmed = email.trim()
  if (trimmed) {
    window.localStorage.setItem(PENDING_VERIFICATION_EMAIL_KEY, trimmed)
  } else {
    window.localStorage.removeItem(PENDING_VERIFICATION_EMAIL_KEY)
  }
}
