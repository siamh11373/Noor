'use client'

import { useShortcut } from '@/shared/hooks/useShortcuts'
import { useSalahStore } from '@/store'
import { PRAYER_ORDER } from '@/features/faith/lib/prayers'

export interface FaithShortcutHandlers {
  openFridayReview: () => void
}

/**
 * Faith page shortcuts:
 *   1..5 → toggle Fajr / Dhuhr / Asr / Maghrib / Isha
 *   r    → open Friday review dialog
 *   q    → focus Quran log input (#faith-quran-input)
 */
export function useFaithShortcuts(handlers: FaithShortcutHandlers) {
  const togglePrayer = useSalahStore((s) => s.togglePrayer)

  useShortcut('1', () => togglePrayer(PRAYER_ORDER[0]))
  useShortcut('2', () => togglePrayer(PRAYER_ORDER[1]))
  useShortcut('3', () => togglePrayer(PRAYER_ORDER[2]))
  useShortcut('4', () => togglePrayer(PRAYER_ORDER[3]))
  useShortcut('5', () => togglePrayer(PRAYER_ORDER[4]))

  useShortcut('r', () => handlers.openFridayReview(), {}, [handlers.openFridayReview])

  useShortcut('q', () => {
    if (typeof document === 'undefined') return
    const el = document.getElementById('faith-quran-input') as HTMLInputElement | null
    el?.focus()
  })
}
