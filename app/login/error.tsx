'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function LoginError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Login could not load" reset={reset} />
}
