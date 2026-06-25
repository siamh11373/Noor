import { Suspense } from 'react'
import { VerifyEmailClient } from '@/features/auth/components/VerifyEmailClient'
import { AuthSessionProvider } from '@/features/auth/providers/AuthSessionProvider'

export default function VerifyEmailPage() {
  return (
    <AuthSessionProvider>
      <Suspense fallback={null}>
        <VerifyEmailClient />
      </Suspense>
    </AuthSessionProvider>
  )
}
