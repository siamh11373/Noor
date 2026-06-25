'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { usePathname } from 'next/navigation'
import { useShallow } from 'zustand/react/shallow'
import { ThemeToggle } from '@/features/theme/components/ThemeToggle'
import { MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger } from '@/shared/ui/dropdown-menu'
import { useAuth } from '@/features/auth/providers/AuthContext'
import { useSalahStore } from '@/store'
import { useShortcutsUi } from '@/shared/shortcuts/shortcuts'
import { Kbd } from '@/shared/ui/kbd'
import { TimerRunningPill } from '@/features/timer/components/TimerRunningPill'
import { ProfileAvatar } from '@/features/account/components/ProfileAvatar'
import { cn } from '@/shared/utils'
import { AlertCircle, AlertTriangle, CheckCircle2, CheckSquare, Dumbbell, Moon, RefreshCw, Users } from 'lucide-react'

const NAV_ITEMS = [
  { label: 'Faith',   href: '/faith',   accent: 'faith',   icon: Moon },
  { label: 'Tasks',   href: '/tasks',   accent: 'tasks',   icon: CheckSquare },
  { label: 'Fitness', href: '/fitness', accent: 'fitness', icon: Dumbbell },
  { label: 'Circles', href: '/circles', accent: 'circles', icon: Users },
] as const

const ACCENT_CLASSES: Record<string, string> = {
  faith:   'bg-faith-light text-faith-text',
  tasks:   'bg-tasks-light text-tasks-text',
  fitness: 'bg-fitness-light text-fitness-text',
  circles: 'bg-brand-100 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200',
}

export function TopNav() {
  const router = useRouter()
  const pathname = usePathname()
  const { user, profile, signOut, retrySync } = useAuth()
  const { cloudSyncStatus, lastSyncedAt } = useSalahStore(useShallow(state => ({
    cloudSyncStatus: state.cloudSyncStatus,
    lastSyncedAt: state.lastSyncedAt,
  })))
  const openShortcutsHelp = useShortcutsUi(state => state.setHelpOpen)

  const displayName = profile?.display_name?.trim() || user?.email?.split('@')[0] || 'Account'
  const syncLabel = cloudSyncStatus === 'synced'
    ? lastSyncedAt
      ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
      : 'Synced'
    : cloudSyncStatus === 'syncing'
    ? 'Syncing…'
    : cloudSyncStatus === 'error'
    ? 'Sync paused'
    : cloudSyncStatus === 'stale'
    ? 'Using saved data'
    : cloudSyncStatus === 'conflict'
    ? 'Sync conflict'
    : 'Cloud idle'
  const syncBanner = cloudSyncStatus === 'stale'
    ? 'Using saved data from this browser. Cloud sync will retry when you reconnect.'
    : cloudSyncStatus === 'conflict'
    ? "This device and the cloud both changed. Retry sync to send this device's latest changes."
    : cloudSyncStatus === 'error'
    ? 'Cloud sync is paused. Your changes are saved on this device.'
    : null
  const canRetry = cloudSyncStatus === 'error' || cloudSyncStatus === 'stale' || cloudSyncStatus === 'conflict'

  return (
    <>
      <header className="theme-topnav-header sticky top-0 z-30 border-b border-surface-border bg-surface-bg/92 backdrop-blur">
      <div className="relative flex min-h-[72px] min-w-0 items-center justify-between gap-3 px-4 py-2 sm:h-[80px] sm:px-6 sm:py-0">
        {/* Left: logo only */}
        <Link href="/faith" className="flex min-w-0 shrink-0 items-center gap-3">
          <Image
            src="/logo.png"
            alt=""
            width={80}
            height={80}
            className="h-16 w-16 shrink-0 rounded-full sm:h-20 sm:w-20"
            sizes="(max-width: 640px) 64px, 80px"
          />
          <span className="sr-only">Noor home</span>
          <p aria-hidden className="hidden text-[26px] font-semibold tracking-tight text-ink-primary sm:block">
            Noor
          </p>
        </Link>

        {/* Center: absolutely positioned nav pill */}
        <nav
          aria-label="Dashboard"
          className="theme-topnav-navpill hidden gap-1 rounded-2xl border border-surface-border bg-surface-card p-1.5 shadow-card transition-shadow duration-300 ease-out sm:absolute sm:left-1/2 sm:flex sm:w-auto sm:-translate-x-1/2 sm:overflow-visible"
        >
          {NAV_ITEMS.map(item => {
            const active = pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-[10px] px-4 py-2 text-[15px] transition-[transform,background-color,color,box-shadow] duration-200 ease-out active:scale-[0.985]',
                  active
                    ? cn('font-medium shadow-control', ACCENT_CLASSES[item.accent])
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary hover:shadow-control',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Right: sync + theme + avatar */}
        <div className="flex shrink-0 items-center gap-2.5">
          <TimerRunningPill />
          <button
            type="button"
            aria-label={canRetry ? `${syncLabel}. Retry sync` : syncLabel}
            title={syncLabel}
            onClick={() => {
              if (canRetry) {
                void retrySync()
              }
            }}
            className="hidden items-center justify-center rounded-full p-2 text-ink-secondary transition-colors hover:bg-surface-muted hover:text-ink-primary md:flex"
          >
            {cloudSyncStatus === 'synced' && <CheckCircle2 className="h-5 w-5 text-faith-text" />}
            {cloudSyncStatus === 'syncing' && <RefreshCw className="h-5 w-5 animate-spin text-brand-500" />}
            {cloudSyncStatus === 'error' && <AlertCircle className="h-5 w-5 text-fitness-text" />}
            {cloudSyncStatus === 'stale' && <AlertTriangle className="h-5 w-5 text-brand-500" />}
            {cloudSyncStatus === 'conflict' && <AlertTriangle className="h-5 w-5 text-fitness-text" />}
            {cloudSyncStatus === 'idle' && <RefreshCw className="h-5 w-5 text-ink-muted" />}
          </button>
          <ThemeToggle />
          <MenuRoot>
            <MenuTrigger asChild>
              <button
                type="button"
                aria-label={`Account menu for ${displayName}`}
                title="Account menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-surface-border shadow-control outline-none transition-[transform,box-shadow] duration-200 ease-out hover:shadow-control-hover active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-brand-300 overflow-hidden"
              >
                <ProfileAvatar
                  name={displayName}
                  avatarUrl={profile?.avatar_url}
                  accent={profile?.accent_color}
                  size={36}
                />
              </button>
            </MenuTrigger>
            <MenuContent align="end">
              <div className="px-3 py-2">
                <p className="text-[13px] font-semibold text-ink-primary">{displayName}</p>
                <p className="mt-0.5 text-[12px] text-ink-muted">{user?.email || 'No email'}</p>
                <p className="mt-1 text-[12px] text-brand-400">{syncLabel}</p>
              </div>
              <MenuSeparator className="my-1 h-px bg-surface-border" />
              <MenuItem
                onSelect={() => openShortcutsHelp(true)}
                className="flex items-center gap-3"
              >
                <span>Keyboard shortcuts</span>
                <Kbd keys={['?']} className="ml-auto" />
              </MenuItem>
              <MenuSeparator className="my-1 h-px bg-surface-border" />
              <MenuItem onSelect={() => router.push('/account')}>Account settings</MenuItem>
              <MenuItem onSelect={() => router.push('/reset-password')}>Reset password</MenuItem>
              <MenuSeparator className="my-1 h-px bg-surface-border" />
              <MenuItem
                onSelect={() => {
                  void signOut().then(() => router.push('/login'))
                }}
                className="text-fitness-text focus:text-fitness-text"
              >
                Sign out
              </MenuItem>
            </MenuContent>
          </MenuRoot>
        </div>

      </div>
        {syncBanner ? (
          <div className="border-t border-surface-border bg-surface-raised/95 px-5 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-5xl flex-col gap-2 text-[13px] text-ink-secondary sm:flex-row sm:items-center sm:justify-center">
              <span>{syncBanner}</span>
              <button
                type="button"
                onClick={() => void retrySync()}
                className="inline-flex w-fit items-center gap-1.5 rounded-[10px] border border-surface-border bg-surface-card px-3 py-1.5 text-[12px] font-medium text-ink-secondary shadow-control transition-colors hover:border-brand-300 hover:text-brand-500 disabled:cursor-not-allowed disabled:opacity-75"
                disabled={cloudSyncStatus === 'syncing'}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                Retry sync
              </button>
            </div>
          </div>
        ) : null}
      </header>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-surface-border bg-surface-card/96 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-10px_32px_rgba(15,23,42,0.08)] backdrop-blur sm:hidden"
      >
        <div className="mx-auto grid max-w-[430px] grid-cols-4 gap-1">
          {NAV_ITEMS.map(item => {
            const active = pathname.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-medium transition-[background-color,color,box-shadow] duration-150',
                  active
                    ? cn('shadow-control', ACCENT_CLASSES[item.accent])
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink-secondary',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
