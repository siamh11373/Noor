'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useShallow } from 'zustand/react/shallow'
import { TopNav } from '@/features/dashboard-shell/components/TopNav'
import { AppLoadingScreen } from '@/features/dashboard-shell/components/AppLoadingScreen'
import { AuthProvider } from '@/features/auth/providers/AuthProvider'
import { useSalahStore } from '@/store'
import { ShortcutsHelpDialog } from '@/shared/ui/shortcuts-help'
import { ToastHost } from '@/shared/ui/toast-host'
import { TimerDialog } from '@/features/timer/components/TimerDialog'
import { useGlobalShortcuts } from '@/shared/hooks/useGlobalShortcuts'
import { useHistoryShortcuts } from '@/shared/hooks/useHistoryShortcuts'
import { useFirstVisitHint } from '@/shared/hooks/useFirstVisitHint'
import { useTimerEngine } from '@/features/timer/hooks/useTimer'
import { toast } from '@/shared/ui/toast-host'

function ShellShortcuts({ ready }: { ready: boolean }) {
  useGlobalShortcuts()
  useHistoryShortcuts()
  useFirstVisitHint(ready)
  useTimerEngine()
  return null
}

function useIsPinkTheme() {
  const [isPink, setIsPink] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const syncTheme = () => setIsPink(root.dataset.theme === 'pink')
    syncTheme()

    const observer = new MutationObserver(syncTheme)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  return isPink
}

function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const segment = pathname?.split('/')[1] ?? 'root'
  return (
    <div key={segment} className="route-transition">
      {children}
    </div>
  )
}

function HyacinthOverlay() {
  return (
    <div aria-hidden className="theme-hyacinth-overlay">
      <Image
        src="/florals/pink-hyacinth.png"
        alt=""
        aria-hidden
        width={1588}
        height={2667}
        className="theme-hyacinth-wing theme-hyacinth-wing-left"
        sizes="(max-width: 768px) 340px, 560px"
        priority={false}
      />
      <Image
        src="/florals/pink-hyacinth.png"
        alt=""
        aria-hidden
        width={1588}
        height={2667}
        className="theme-hyacinth-wing theme-hyacinth-wing-right"
        sizes="(max-width: 768px) 460px, 760px"
        priority={false}
      />
      <Image
        src="/florals/pink-hyacinth-tall.png"
        alt=""
        aria-hidden
        width={1588}
        height={1588}
        className="theme-hyacinth-wing theme-hyacinth-wing-bottom-left"
        sizes="(max-width: 768px) 460px, 720px"
        priority={false}
      />
      <Image
        src="/florals/pink-hyacinth.png"
        alt=""
        aria-hidden
        width={1588}
        height={2667}
        className="theme-hyacinth-wing theme-hyacinth-wing-bottom-right"
        sizes="(max-width: 768px) 320px, 500px"
        priority={false}
      />
      <Image
        src="/florals/pink-lily.png"
        alt=""
        aria-hidden
        width={1588}
        height={1588}
        className="theme-hyacinth-wing theme-lily-top-right"
        sizes="(max-width: 768px) 260px, 480px"
        priority={false}
      />
      <Image
        src="/florals/pink-hyacinth-tall.png"
        alt=""
        aria-hidden
        width={1588}
        height={1588}
        className="theme-hyacinth-wing theme-hyacinth-top-left"
        sizes="(max-width: 768px) 320px, 600px"
        priority={false}
      />
      <Image
        src="/florals/pink-lily.png"
        alt=""
        aria-hidden
        width={1588}
        height={1588}
        className="theme-hyacinth-wing theme-lily-bottom-right"
        sizes="(max-width: 768px) 320px, 540px"
        priority={false}
      />
      <Image
        src="/florals/pink-lily-2.png"
        alt=""
        aria-hidden
        width={1588}
        height={1588}
        className="theme-hyacinth-wing theme-lily-top-center"
        sizes="(max-width: 768px) 560px, 1040px"
        priority={false}
      />
    </div>
  )
}

function DashboardShellInner({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const isPinkTheme = useIsPinkTheme()
  const { authStatus, dataHydrated, profile } = useSalahStore(useShallow(state => ({
    authStatus: state.authStatus,
    dataHydrated: state.dataHydrated,
    profile: state.currentProfile,
  })))

  useEffect(() => {
    setReady(true)
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.has('welcomed')) return

    // Strip the param so a page refresh doesn't re-trigger the toast
    const clean = new URL(window.location.href)
    clean.searchParams.delete('welcomed')
    window.history.replaceState({}, '', clean.toString())

    const firstName = profile?.display_name?.trim().split(' ')[0]
    const name = firstName ? `, ${firstName}` : ''
    const id = setTimeout(() => {
      toast.show(`Welcome back${name}!`, { tone: 'success', durationMs: 3500 })
    }, 400)
    return () => clearTimeout(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // intentionally mount-only — param is stripped immediately

  const shellReady = ready && authStatus !== 'loading' && dataHydrated

  if (!shellReady) {
    return <AppLoadingScreen />
  }

  return (
    <div className="theme-shell-canvas min-h-screen bg-surface-bg">
      {isPinkTheme ? <HyacinthOverlay /> : null}
      <div className="relative z-10">
        <TopNav />
        <div className="pb-[76px] sm:pb-0">
          <RouteTransition>{children}</RouteTransition>
        </div>
        <ShellShortcuts ready={shellReady} />
        <ShortcutsHelpDialog />
        <TimerDialog />
        <ToastHost />
      </div>
    </div>
  )
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <DashboardShellInner>{children}</DashboardShellInner>
    </AuthProvider>
  )
}
