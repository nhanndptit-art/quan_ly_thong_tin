import type { ActionType } from './types'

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
