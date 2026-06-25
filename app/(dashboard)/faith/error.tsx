'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function FaithError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Faith could not load" reset={reset} />
}
