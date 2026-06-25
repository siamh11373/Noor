import { Suspense } from 'react'
import { AuthPage } from '@/features/auth/components/AuthPage'
import { AuthSessionProvider } from '@/features/auth/providers/AuthSessionProvider'

export default function LoginPage() {
  return (
    <AuthSessionProvider>
      <Suspense fallback={null}>
        <AuthPage mode="login" />
      </Suspense>
    </AuthSessionProvider>
  )
}
