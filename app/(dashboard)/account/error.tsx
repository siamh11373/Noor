'use client'

import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'

export default function AccountError({ reset }: { reset: () => void }) {
  return <RouteErrorState title="Account could not load" reset={reset} />
}
