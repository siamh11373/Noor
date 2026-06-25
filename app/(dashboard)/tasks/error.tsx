'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function TasksError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Tasks could not load" reset={reset} />
}
