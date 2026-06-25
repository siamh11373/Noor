'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function CirclesError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Circles could not load" reset={reset} />
}
