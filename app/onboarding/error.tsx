'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function OnboardingError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Onboarding could not load" reset={reset} />
}
