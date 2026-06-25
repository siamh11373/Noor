'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function VerifyEmailError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Email verification could not load" reset={reset} />
}
