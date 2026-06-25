export function RouteLoadingState() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm rounded-2xl border border-surface-border bg-surface-card px-6 py-6 text-center shadow-card">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-brand-200 border-t-brand-500" />
        <p className="mt-4 text-sm font-medium text-ink-secondary">Loading...</p>
      </div>
    </main>
  )
}
