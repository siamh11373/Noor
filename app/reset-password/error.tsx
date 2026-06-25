'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function ResetPasswordError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Password reset could not load" reset={reset} />
}
