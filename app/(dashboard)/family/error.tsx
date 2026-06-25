'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function FamilyError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Family could not load" reset={reset} />
}
