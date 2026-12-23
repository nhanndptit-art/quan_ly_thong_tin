export type InterestMethod = 'none' | 'simple' | 'compound'
export type InterestCycle = 'calendar_month' | 'anniversary'

export function isDateString(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function localDate(date = new Date(), timeZone = 'Asia/Ho_Chi_Minh') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

function monthDate(startDate: string, monthOffset: number, day: number) {
  const [year, month] = startDate.split('-').map(Number)
  const totalMonths = year * 12 + month - 1 + monthOffset
  const targetYear = Math.floor(totalMonths / 12)
  const normalizedMonth = totalMonths - targetYear * 12
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate()
  const targetDay = Math.min(day, lastDay)
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`
}

export function shiftDateByMonths(date: string, monthOffset: number) {
  if (!isDateString(date) || !Number.isInteger(monthOffset)) return null
  return monthDate(date, monthOffset, Number(date.slice(-2)))
}

export function dueInterestPeriods(startDate: string, cycle: InterestCycle, throughDate: string) {
  if (!isDateString(startDate) || !isDateString(throughDate) || startDate >= throughDate) return []
  const anchorDay = Number(startDate.slice(-2))
  const periods: string[] = []
  for (let monthOffset = 1; monthOffset <= 1200; monthOffset += 1) {
    const periodDate = monthDate(startDate, monthOffset, cycle === 'calendar_month' ? 1 : anchorDay)
    if (periodDate > throughDate) break
    periods.push(periodDate)
  }
  return periods
}

export function monthlyInstallments(startDate: string, day: number, count: number) {
  if (!isDateString(startDate) || !Number.isInteger(day) || day < 1 || day > 31) return []
  const firstOffset = monthDate(startDate, 0, day) < startDate ? 1 : 0
  return Array.from({ length: count }, (_, index) => {
    const dueDate = monthDate(startDate, firstOffset + index, day)
    return { periodKey: dueDate.slice(0, 7), dueDate }
  })
}

export function monthlyInstallmentsInRange(startDate: string, day: number, fromDate: string, throughDate: string) {
  if (!isDateString(startDate) || !isDateString(fromDate) || !isDateString(throughDate) || fromDate > throughDate) return []
  if (!Number.isInteger(day) || day < 1 || day > 31) return []
  const startParts = startDate.split('-').map(Number)
  const fromParts = fromDate.split('-').map(Number)
  const firstRelevantOffset = Math.max(0, (fromParts[0] - startParts[0]) * 12 + fromParts[1] - startParts[1] - 1)
  const firstOffset = monthDate(startDate, 0, day) < startDate ? 1 : 0
  const installments = []
  for (let offset = Math.max(firstOffset, firstRelevantOffset); offset < 1200; offset += 1) {
    const dueDate = monthDate(startDate, offset, day)
    if (dueDate > throughDate) break
    if (dueDate >= fromDate) installments.push({ periodKey: dueDate.slice(0, 7), dueDate })
  }
  return installments
}

export function calculateInterest(baseAmount: number, rateTenths: number) {
  if (!Number.isSafeInteger(baseAmount) || baseAmount < 0 || !Number.isInteger(rateTenths) || rateTenths < 0 || rateTenths > 1000) {
    throw new RangeError('Interest inputs are outside supported limits')
  }
  return Math.round(baseAmount * rateTenths / 1000)
}

export function interestBase(method: InterestMethod, principal: number, accruedInterest: number) {
  if (method === 'none') return 0
  if (method === 'simple') return Math.max(0, principal)
  return Math.max(0, principal) + Math.max(0, accruedInterest)
}

export function nextMonthlyDueDate(startDate: string, day: number) {
  const first = monthlyInstallments(startDate, day, 1)[0]
  return first?.dueDate ?? null
}
