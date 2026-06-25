import { OnboardingFlow } from '@/features/onboarding/components/OnboardingFlow'
import { AuthProvider } from '@/features/auth/providers/AuthProvider'

export default function OnboardingPage() {
  return (
    <AuthProvider>
      <OnboardingFlow />
    </AuthProvider>
  )
}
