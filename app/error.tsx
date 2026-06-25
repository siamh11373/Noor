'use client'

import { useEffect } from 'react'
import { RouteErrorState } from '@/shared/ui/route-state/RouteErrorState'
import { safeErrorCode, telemetryWarn } from '@/infrastructure/telemetry'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    telemetryWarn('route.error', {
      route: 'app',
      errorCode: safeErrorCode(error),
      hasDigest: Boolean(error.digest),
    })
  }, [error])

  return <RouteErrorState reset={reset} />
}
