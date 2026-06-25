'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function SignupError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Signup could not load" reset={reset} />
}
