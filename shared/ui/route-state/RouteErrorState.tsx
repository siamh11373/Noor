'use client'

type RouteErrorStateProps = {
  title?: string
  message?: string
  reset?: () => void
}

export function RouteErrorState({
  title = 'Something went wrong',
  message = 'This page could not finish loading.',
  reset,
}: RouteErrorStateProps) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-surface-border bg-surface-card px-6 py-6 text-center shadow-card">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-ink-secondary">{message}</p>
        {reset ? (
          <button type="button" onClick={reset} className="btn-primary mt-5">
            Try again
          </button>
        ) : null}
      </section>
    </main>
  )
}
