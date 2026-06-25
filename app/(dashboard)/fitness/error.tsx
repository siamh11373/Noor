'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function FitnessError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Fitness could not load" reset={reset} />
}
