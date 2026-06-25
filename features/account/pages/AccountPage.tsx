'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { DashboardPanel, PageHero } from '@/shared/ui'
import { useAuth } from '@/features/auth/providers/AuthContext'
import { useSalahStore } from '@/store'
import { MADHAB_OPTIONS, MADHAB_META } from '@/features/faith/lib/madhabs'
import { ProfileAvatar } from '@/features/account/components/ProfileAvatar'
import { ACCENT_COLORS, type AccentColor, type Madhab } from '@/shared/types'
import { cn } from '@/shared/utils'

// SECURITY FIX: enforce a maximum display name length to prevent oversized data in the database
const DISPLAY_NAME_MAX_LENGTH = 100
const MAX_AVATAR_BYTES = 2 * 1024 * 1024
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const ACCENT_SWATCH: Record<AccentColor, string> = {
  brand: 'bg-brand-400',
  faith: 'bg-faith',
  tasks: 'bg-tasks',
  fitness: 'bg-fitness',
  family: 'bg-family',
}

async function resizeImageToPng(file: File, max = 256): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas context unavailable')
  ctx.drawImage(bitmap, 0, 0, w, h)
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('encode failed'))), 'image/png', 0.92)
  })
}

export default function AccountPage() {
  const { client, profile, user, refreshProfile } = useAuth()
  const madhab = useSalahStore(state => state.settings.madhab)
  const updateSettings = useSalahStore(state => state.updateSettings)
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [avatarMessage, setAvatarMessage] = useState('')
  const [avatarError, setAvatarError] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '')
  }, [profile?.display_name])

  async function handleAvatarFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !client || !user) return

    setAvatarError('')
    setAvatarMessage('')

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Use a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image must be under 2 MB.')
      return
    }

    setAvatarBusy(true)
    try {
      const resized = await resizeImageToPng(file, 256)
      const path = `${user.id}/avatar.png`
      const { error: uploadError } = await client.storage
        .from('avatars')
        .upload(path, resized, { upsert: true, contentType: 'image/png', cacheControl: '3600' })
      if (uploadError) {
        setAvatarError('Could not upload photo. Please try again.')
        setAvatarBusy(false)
        return
      }
      const { data } = client.storage.from('avatars').getPublicUrl(path)
      const publicUrl = `${data.publicUrl}?v=${Date.now()}`
      const { error: updateErr } = await client
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)
      if (updateErr) {
        setAvatarError('Photo uploaded but profile not saved. Please try again.')
        setAvatarBusy(false)
        return
      }
      await refreshProfile()
      setAvatarMessage('Photo updated.')
    } catch {
      setAvatarError('Could not process this image.')
    } finally {
      setAvatarBusy(false)
    }
  }

  async function handleRemoveAvatar() {
    if (!client || !user) return
    setAvatarBusy(true)
    setAvatarError('')
    setAvatarMessage('')
    const { error: removeError } = await client.storage.from('avatars').remove([`${user.id}/avatar.png`])
    if (removeError) {
      setAvatarError('Could not remove photo. Please try again.')
      setAvatarBusy(false)
      return
    }
    const { error: updateErr } = await client
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', user.id)
    if (updateErr) {
      setAvatarError('Could not remove photo. Please try again.')
      setAvatarBusy(false)
      return
    }
    await refreshProfile()
    setAvatarMessage('Photo removed.')
    setAvatarBusy(false)
  }

  async function handleAccentChange(accent: AccentColor) {
    if (!client || !user) return
    setAvatarError('')
    setAvatarMessage('')
    const { error: updateErr } = await client
      .from('profiles')
      .update({ accent_color: accent })
      .eq('id', user.id)
    if (updateErr) {
      setAvatarError('Could not save accent. Please try again.')
      return
    }
    await refreshProfile()
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!client || !user) {
      return
    }

    // SECURITY FIX: validate display name length before writing to the database
    const trimmed = displayName.trim() || null
    if (trimmed && trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
      setError(`Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.`)
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const { error: updateError } = await client
      .from('profiles')
      .update({ display_name: trimmed })
      .eq('id', user.id)

    if (updateError) {
      // SECURITY FIX: show generic error instead of raw Supabase error message to avoid
      // leaking database internals or constraint names to the client
      setError('Could not save changes. Please try again.')
      setSaving(false)
      return
    }

    await refreshProfile()
    setMessage('Account updated.')
    setSaving(false)
  }

  return (
    <main className="space-y-5 px-6 py-6">
      <PageHero
        eyebrow="Account"
        title="Settings"
        description="Manage the name shown in your accountability circle and the email attached to your personal account."
      />

      <DashboardPanel title="Profile photo" description="Shown on your nav, accountability board, and circle members.">
        {(avatarMessage || avatarError) && (
          <div
            className={cn(
              'mb-4 rounded-xl border px-4 py-2.5 text-[13px]',
              avatarError
                ? 'border-fitness/20 bg-fitness-light/40 text-fitness-text'
                : 'border-brand-200 bg-brand-50 text-ink-secondary',
            )}
          >
            {avatarError || avatarMessage}
          </div>
        )}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ProfileAvatar
            name={profile?.display_name || user?.email || 'You'}
            avatarUrl={profile?.avatar_url}
            accent={profile?.accent_color}
            size={88}
            ring
          />
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-primary px-4"
                disabled={avatarBusy}
              >
                {avatarBusy ? 'Working...' : profile?.avatar_url ? 'Replace photo' : 'Upload photo'}
              </button>
              {profile?.avatar_url && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="btn-secondary px-4"
                  disabled={avatarBusy}
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-[12px] text-ink-ghost">JPG, PNG, or WebP. Max 2 MB. We resize to 256px.</p>

            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-ghost">
                Accent color
              </p>
              <div className="flex flex-wrap gap-2">
                {ACCENT_COLORS.map(accent => {
                  const active = (profile?.accent_color ?? 'brand') === accent
                  return (
                    <button
                      key={accent}
                      type="button"
                      onClick={() => handleAccentChange(accent)}
                      title={accent}
                      aria-label={`Set accent ${accent}`}
                      aria-pressed={active}
                      className={cn(
                        'h-8 w-8 rounded-full transition-transform',
                        ACCENT_SWATCH[accent],
                        active
                          ? 'ring-2 ring-offset-2 ring-offset-surface-card ring-ink-primary scale-110'
                          : 'hover:scale-105',
                      )}
                    />
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </DashboardPanel>

      <DashboardPanel title="Profile details" description="Keep your personal account details current.">
        {(message || error) && (
          <div
            className={`mb-5 rounded-xl border px-4 py-3 text-[13px] ${
              error
                ? 'border-fitness/20 bg-fitness-light/40 text-fitness-text'
                : 'border-brand-200 bg-brand-50 text-ink-secondary'
            }`}
          >
            {error || message}
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSave}>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-ghost">
              Display name
            </label>
            <input
              value={displayName}
              onChange={event => setDisplayName(event.target.value)}
              className="input-base"
              placeholder="Your name"
              maxLength={DISPLAY_NAME_MAX_LENGTH}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-ghost">
              Email
            </label>
            <input value={user?.email ?? ''} className="input-base" disabled />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="submit" className="btn-primary px-5" disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
            <Link href="/reset-password" className="btn-secondary">
              Reset password
            </Link>
          </div>
        </form>
      </DashboardPanel>

      <DashboardPanel
        title="Prayer calculation"
        description="Your madhab sets the Asr timing. Fajr, Dhuhr, Maghrib, and Isha are identical across all four."
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-ghost">
              Madhab
            </label>
            <select
              value={madhab}
              onChange={event => updateSettings({ madhab: event.target.value as Madhab })}
              className="input-base max-w-xs"
            >
              {MADHAB_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <p className="mt-1.5 text-[12px] leading-snug text-ink-ghost">
              {MADHAB_META[madhab].description}
            </p>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-raised/60 px-4 py-3 text-[12px] leading-6 text-ink-secondary">
            <p className="font-medium text-ink-primary">How Asr is computed</p>
            <p className="mt-1">
              Hanafi uses shadow × 2 (later afternoon). Shafi&rsquo;i, Maliki, and Hanbali share shadow × 1 (earlier
              afternoon). Changes save automatically and sync to your other devices.
            </p>
          </div>
        </div>
      </DashboardPanel>
    </main>
  )
}
