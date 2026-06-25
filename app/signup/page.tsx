import { Suspense } from 'react'
import { AuthPage } from '@/features/auth/components/AuthPage'
import { AuthSessionProvider } from '@/features/auth/providers/AuthSessionProvider'

export default function SignupPage() {
  return (
    <AuthSessionProvider>
      <Suspense fallback={null}>
        <AuthPage mode="signup" />
      </Suspense>
    </AuthSessionProvider>
  )
}
