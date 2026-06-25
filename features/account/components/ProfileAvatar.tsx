'use client'

import Image from 'next/image'
import { cn } from '@/shared/utils'
import type { AccentColor } from '@/shared/types'

const ACCENT_BG: Record<AccentColor, string> = {
  brand: 'bg-brand-100 text-brand-500',
  faith: 'bg-faith-light text-faith-text',
  tasks: 'bg-tasks-light text-tasks-text',
  fitness: 'bg-fitness-light text-fitness-text',
  family: 'bg-family-light text-family-text',
}

const ACCENT_RING: Record<AccentColor, string> = {
  brand: 'ring-brand-200',
  faith: 'ring-faith-border',
  tasks: 'ring-tasks-border',
  fitness: 'ring-fitness-border',
  family: 'ring-family-border',
}

const SUPABASE_AVATAR_URL_PATTERN = /^https:\/\/[a-zA-Z0-9.-]+\.supabase\.co\/storage\/v1\/object\/public\/avatars\/.+$/

export function accentClasses(accent: AccentColor | null | undefined) {
  return ACCENT_BG[accent ?? 'brand']
}

export function accentRing(accent: AccentColor | null | undefined) {
  return ACCENT_RING[accent ?? 'brand']
}

function safeAvatarUrl(value: string | null | undefined): string | null {
  if (!value || /\s/.test(value)) return null

  if (value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\')) {
    return value
  }

  if (SUPABASE_AVATAR_URL_PATTERN.test(value)) {
    return value
  }

  return null
}

interface ProfileAvatarProps {
  name: string
  avatarUrl?: string | null
  accent?: AccentColor | null
  size?: number
  className?: string
  ring?: boolean
}

export function ProfileAvatar({
  name,
  avatarUrl,
  accent,
  size = 36,
  className,
  ring = false,
}: ProfileAvatarProps) {
  const initial = (name?.trim()?.[0] ?? '?').toUpperCase()
  const dimension = { width: size, height: size }
  const fontSize = Math.max(11, Math.round(size * 0.42))
  const imageUrl = safeAvatarUrl(avatarUrl)

  if (imageUrl) {
    return (
      <Image
        src={imageUrl}
        alt={name ? `${name} profile photo` : 'Profile photo'}
        width={size}
        height={size}
        sizes={`${size}px`}
        unoptimized
        style={dimension}
        className={cn(
          'rounded-full object-cover bg-surface-raised',
          ring && cn('ring-2 ring-offset-1 ring-offset-surface-card', accentRing(accent)),
          className,
        )}
      />
    )
  }

  return (
    <span
      style={{ ...dimension, fontSize }}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-semibold leading-none select-none',
        accentClasses(accent),
        ring && cn('ring-2 ring-offset-1 ring-offset-surface-card', accentRing(accent)),
        className,
      )}
      aria-label={name}
    >
      {initial}
    </span>
  )
}
