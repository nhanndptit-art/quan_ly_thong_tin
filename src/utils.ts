import type { ActionType, LichSuItem } from './types'

export const fmt = (n: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`

export const fmtPct = (n: number): string => `${n.toFixed(1)}%`

export function classifyAction(action: string, amount: number): ActionType {
  if (amount === 0) return 'init'
  const a = action.toLowerCase()
  if (a.includes('lãi') || a.includes('cộng')) return 'auto'
  if (a.includes('thanh toán') || a.includes('trả') || a.includes('trừ')) return 'pay'
  return 'other'
}

export function formatTime(s: string): { date: string; time: string } {
  const parts = s.split(' ')
  return {
    date: parts[0] ?? s,
    time: parts[1]?.slice(0, 5) ?? '',
  }
}

/** Converts "DD/MM/YYYY HH:mm:ss" -> "YYYY-MM" for sorting/filtering. */
export function getMonthKey(thoiGian: string): string {
  const datePart = thoiGian.split(' ')[0] ?? ''
  const [, m, y] = datePart.split('/')
  if (!m || !y) return ''
  return `${y}-${m.padStart(2, '0')}`
}

/** Formats "YYYY-MM" -> "Tháng MM/YYYY". */
export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-')
  if (!y || !m) return monthKey
  return `Tháng ${m}/${y}`
}

export interface MonthOption {
  key: string
  label: string
  count: number
}

/** Returns unique months from history, newest first. */
export function getAvailableMonths(lichSu: LichSuItem[]): MonthOption[] {
  const counts = new Map<string, number>()
  for (const item of lichSu) {
    const key = getMonthKey(item.thoi_gian)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, count]) => ({
      key,
      label: formatMonthLabel(key),
      count,
    }))
}
