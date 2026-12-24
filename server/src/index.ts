import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Context } from 'hono'

import {
  calculateInterest,
  dueInterestPeriods,
  interestBase,
  isDateString,
  localDate,
  monthlyInstallmentsInRange,
  shiftDateByMonths,
  type InterestCycle,
  type InterestMethod,
} from './debt-calculations'

type Bindings = { DB: D1Database; APP_ENV: string; CORS_ORIGIN?: string }
type AppContext = Context<{ Bindings: Bindings }>
type DebtSettings = {
  id: string
  amount: number
  status: string
  interest_method: InterestMethod
  interest_rate_tenths: number
  interest_cycle: InterestCycle
  interest_start_date: string | null
  repayment_type: 'none' | 'due_date' | 'monthly'
  monthly_due_day: number | null
  monthly_amount: number | null
  repayment_start_date: string | null
}

const app = new Hono<{ Bindings: Bindings }>()
const INTEREST_METHODS: InterestMethod[] = ['none', 'simple', 'compound']
const INTEREST_CYCLES: InterestCycle[] = ['calendar_month', 'anniversary']
const REPAYMENT_TYPES = ['none', 'due_date', 'monthly'] as const

function isInterestMethod(value: unknown): value is InterestMethod {
  return INTEREST_METHODS.includes(value as InterestMethod)
}

function isInterestCycle(value: unknown): value is InterestCycle {
  return INTEREST_CYCLES.includes(value as InterestCycle)
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password: string) {
  const iterations = 100_000
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return `pbkdf2-sha256:${iterations}:${bytesToHex(salt)}:${bytesToHex(new Uint8Array(bits))}`
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  return difference === 0
}

async function verifyPassword(password: string, storedHash: string) {
  if (storedHash.startsWith('sha256:')) {
    return constantTimeEqual(storedHash, `sha256:${await sha256(password)}`)
  }

  const [scheme, iterationText, saltHex, expectedHash] = storedHash.split(':')
  const iterations = Number(iterationText)
  if (scheme !== 'pbkdf2-sha256' || !Number.isInteger(iterations) || iterations < 100_000 || iterations > 1_000_000) return false
  if (!/^[\da-f]{32}$/i.test(saltHex ?? '') || !/^[\da-f]{64}$/i.test(expectedHash ?? '')) return false

  const salt = Uint8Array.from(saltHex.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return constantTimeEqual(bytesToHex(new Uint8Array(bits)), expectedHash.toLowerCase())
}

async function readJson<T>(c: AppContext) {
  return c.req.json<T>().catch(() => ({} as T))
}

async function requestUserId(c: AppContext) {
  const bearerToken = c.req.header('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const rawToken = bearerToken ?? getCookie(c, 'quanly_session')
  if (!rawToken) return null
  const row = await c.env.DB.prepare(
    "SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > datetime('now')",
  ).bind(await sha256(rawToken)).first<{ user_id: string }>()
  return row?.user_id ?? null
}

async function requireUser(c: AppContext) {
  const userId = await requestUserId(c)
  if (!userId) return { userId: null, response: c.json({ error: { code: 'UNAUTHORIZED', message: 'Vui lòng đăng nhập' } }, 401) }
  return { userId, response: null }
}

function validInterestSettings(method: unknown, rate: unknown, cycle: unknown) {
  if (!isInterestMethod(method) || !isInterestCycle(cycle)) return null
  if (method === 'none') return rate === 0 || rate === undefined || rate === null ? { method, rateTenths: 0, cycle } : null
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0.1 || rate > 100 || !Number.isInteger(rate * 10)) return null
  return { method, rateTenths: Math.round(rate * 10), cycle }
}

function shiftMonths(date: string, offset: number) {
  return shiftDateByMonths(date, offset) ?? date
}

async function getDebtBalance(db: D1Database, debtId: string) {
  const result = await db.prepare(`
    SELECT
      MAX(0, d.amount + COALESCE(SUM(l.principal_delta), 0)) AS principal,
      MAX(0, COALESCE(SUM(l.interest_delta), 0)) AS interest
    FROM debts d
    LEFT JOIN debt_ledger l ON l.debt_id = d.id
    WHERE d.id = ?
    GROUP BY d.id, d.amount
  `).bind(debtId).first<{ principal: number; interest: number }>()
  if (!result) throw new Error(`Missing debt while calculating balance: ${debtId}`)
  return result
}

async function recordDebtEvent(
  db: D1Database,
  event: {
    debtId: string
    eventType: string
    occurredAt: string
    amount?: number
    principalDelta?: number
    interestDelta?: number
    principalAfter: number
    interestAfter: number
    interestRateTenths?: number | null
    paymentId?: string | null
    note?: string | null
    periodKey?: string | null
  },
) {
  await db.prepare(`
    INSERT INTO debt_ledger (
      id, debt_id, event_type, occurred_at, period_key, amount, principal_delta,
      interest_delta, principal_after, interest_after, interest_rate_tenths, payment_id, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    crypto.randomUUID(),
    event.debtId,
    event.eventType,
    event.occurredAt,
    event.periodKey ?? null,
    event.amount ?? 0,
    event.principalDelta ?? 0,
    event.interestDelta ?? 0,
    event.principalAfter,
    event.interestAfter,
    event.interestRateTenths ?? null,
    event.paymentId ?? null,
    event.note ?? null,
  ).run()
}

async function ensureMonthlyInstallments(db: D1Database, debt: DebtSettings, today: string) {
  if (debt.repayment_type !== 'monthly' || !debt.repayment_start_date || !debt.monthly_due_day || !debt.monthly_amount) return
  const fromDate = shiftMonths(today, -12)
  const throughDate = shiftMonths(today, 12)
  const installments = monthlyInstallmentsInRange(debt.repayment_start_date, debt.monthly_due_day, fromDate, throughDate)
  for (const installment of installments) {
    await db.prepare(`
      INSERT OR IGNORE INTO repayment_installments (id, debt_id, period_key, due_date, expected_amount)
      VALUES (?, ?, ?, ?, ?)
    `).bind(crypto.randomUUID(), debt.id, installment.periodKey, installment.dueDate, debt.monthly_amount).run()
  }
}

async function accrueInterest(db: D1Database, debt: DebtSettings, today: string) {
  if (debt.status === 'settled' || debt.status === 'cancelled' || debt.interest_method === 'none' || !debt.interest_start_date) return
  const periods = dueInterestPeriods(debt.interest_start_date, debt.interest_cycle, today)
  for (const periodDate of periods) {
    const alreadyAccrued = await db.prepare(
      "SELECT id FROM debt_ledger WHERE debt_id = ? AND event_type = 'interest_accrual' AND period_key = ?",
    ).bind(debt.id, periodDate).first<{ id: string }>()
    if (alreadyAccrued) continue
    const balance = await getDebtBalance(db, debt.id)
    const base = interestBase(debt.interest_method, balance.principal, balance.interest)
    if (base === 0) continue
    const amount = calculateInterest(base, debt.interest_rate_tenths)
    const insert = await db.prepare(`
      INSERT OR IGNORE INTO debt_ledger (
        id, debt_id, event_type, occurred_at, period_key, amount, interest_delta,
        principal_after, interest_after, interest_rate_tenths
      ) VALUES (?, ?, 'interest_accrual', ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      crypto.randomUUID(), debt.id, periodDate, periodDate, amount, amount,
      balance.principal, balance.interest + amount, debt.interest_rate_tenths,
    ).run()
    if (insert.meta.changes) {
      await db.prepare("UPDATE debts SET updated_at = datetime('now') WHERE id = ?").bind(debt.id).run()
    }
  }
}

async function runScheduledTasks(db: D1Database) {
  const result = await db.prepare(`
    SELECT d.*, u.timezone
    FROM debts d
    JOIN users u ON u.id = d.owner_user_id
    WHERE d.status NOT IN ('settled', 'cancelled')
  `).all<DebtSettings & { timezone: string }>()
  for (const debt of result.results) {
    const today = localDate(new Date(), debt.timezone || 'Asia/Ho_Chi_Minh')
    await ensureMonthlyInstallments(db, debt, today)
    await accrueInterest(db, debt, today)
  }
}

app.use('/api/*', (c, next) => cors({
  origin: (requestOrigin) => {
    const allowedOrigins = (c.env.CORS_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
    const isQuanlyVercelPreview = requestOrigin.startsWith('https://quan-ly-thong-tin-') && requestOrigin.endsWith('.vercel.app')
    return allowedOrigins.includes(requestOrigin) || isQuanlyVercelPreview ? requestOrigin : undefined
  },
  allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
})(c, next))

app.get('/api/health', (c) => c.json({ ok: true, environment: c.env.APP_ENV }))

app.post('/api/auth/login', async (c) => {
  const body = await readJson<{ email?: string; password?: string }>(c)
  if (!body.email || !body.password) return c.json({ error: { code: 'INVALID_INPUT', message: 'Cần email và mật khẩu' } }, 400)
  const user = await c.env.DB.prepare('SELECT id, username, email, full_name, password_hash FROM users WHERE email = ?')
    .bind(body.email.trim().toLowerCase()).first<{ id: string; username: string; email: string; full_name: string; password_hash: string }>()
  if (!user || !(await verifyPassword(body.password, user.password_hash))) {
    return c.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu không đúng' } }, 401)
  }
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
  await c.env.DB.prepare('INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), await sha256(token), user.id, expiresAt).run()
  setCookie(c, 'quanly_session', token, { httpOnly: true, sameSite: 'Lax', secure: c.env.APP_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 })
  return c.json({ data: { user: { id: user.id, username: user.username, email: user.email, full_name: user.full_name }, token } })
})

app.post('/api/auth/register', async (c) => {
  const body = await readJson<{ username?: string; full_name?: string; email?: string; password?: string }>(c)
  const username = body.username?.trim().toLowerCase()
  const fullName = body.full_name?.trim()
  const email = body.email?.trim().toLowerCase()
  const password = body.password

  if (
    !username || !/^[a-z0-9._-]{3,32}$/.test(username)
    || !fullName || fullName.length > 100
    || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !password || password.length < 8 || password.length > 128
  ) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Vui lòng nhập họ tên, email hợp lệ, tên đăng nhập 3–32 ký tự và mật khẩu dài 8–128 ký tự' } }, 400)
  }

  const existingUser = await c.env.DB.prepare('SELECT id FROM users WHERE email = ? OR username = ? LIMIT 1')
    .bind(email, username).first<{ id: string }>()
  if (existingUser) return c.json({ error: { code: 'ACCOUNT_EXISTS', message: 'Email hoặc tên đăng nhập đã được sử dụng' } }, 409)

  const user = { id: crypto.randomUUID(), username, email, full_name: fullName }
  const insert = await c.env.DB.prepare(`
    INSERT OR IGNORE INTO users (id, username, email, password_hash, full_name)
    VALUES (?, ?, ?, ?, ?)
  `).bind(user.id, user.username, user.email, await hashPassword(password), user.full_name).run()
  if (!insert.meta.changes) return c.json({ error: { code: 'ACCOUNT_EXISTS', message: 'Email hoặc tên đăng nhập đã được sử dụng' } }, 409)

  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
  await c.env.DB.prepare('INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), await sha256(token), user.id, expiresAt).run()
  setCookie(c, 'quanly_session', token, { httpOnly: true, sameSite: 'Lax', secure: c.env.APP_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 })
  return c.json({ data: { user, token } }, 201)
})

app.post('/api/auth/logout', async (c) => {
  const bearerToken = c.req.header('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  const token = bearerToken ?? getCookie(c, 'quanly_session')
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
  deleteCookie(c, 'quanly_session', { path: '/' })
  return c.json({ data: { ok: true } })
})

app.get('/api/me', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const user = await c.env.DB.prepare('SELECT id, username, email, full_name, phone, avatar_url, timezone FROM users WHERE id = ?').bind(userId).first()
  return c.json({ data: user })
})

app.get('/api/summary', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const summary = await c.env.DB.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN d.direction = 'owed_to_user' AND d.status NOT IN ('settled', 'cancelled')
        THEN MAX(0, d.amount + COALESCE(b.principal_delta, 0)) + MAX(0, COALESCE(b.interest_delta, 0)) ELSE 0 END), 0) AS receivable,
      COALESCE(SUM(CASE WHEN d.direction = 'owed_by_user' AND d.status NOT IN ('settled', 'cancelled')
        THEN MAX(0, d.amount + COALESCE(b.principal_delta, 0)) + MAX(0, COALESCE(b.interest_delta, 0)) ELSE 0 END), 0) AS payable,
      COUNT(d.id) AS debt_count,
      SUM(CASE WHEN d.status = 'settled' THEN 1 ELSE 0 END) AS settled_count
    FROM debts d
    LEFT JOIN (
      SELECT debt_id, SUM(principal_delta) AS principal_delta, SUM(interest_delta) AS interest_delta
      FROM debt_ledger GROUP BY debt_id
    ) b ON b.debt_id = d.id
    WHERE d.owner_user_id = ? AND d.status != 'cancelled'
  `).bind(userId).first()
  return c.json({ data: summary })
})

app.get('/api/contacts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare('SELECT * FROM contacts WHERE owner_user_id = ? ORDER BY updated_at DESC').bind(userId).all()
  return c.json({ data: result.results })
})

app.post('/api/contacts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{ name?: string; phone?: string; email?: string; note?: string }>(c)
  if (!body.name?.trim()) return c.json({ error: { code: 'INVALID_INPUT', message: 'Tên danh bạ là bắt buộc' } }, 400)
  const id = crypto.randomUUID()
  await c.env.DB.prepare('INSERT INTO contacts (id, owner_user_id, name, phone, email, note) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, userId, body.name.trim(), body.phone ?? null, body.email ?? null, body.note ?? null).run()
  return c.json({ data: { id } }, 201)
})

app.patch('/api/contacts/:id', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response

  const body = await readJson<Record<string, unknown>>(c)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Thông tin danh bạ không hợp lệ' } }, 400)
  }
  const fields = ['name', 'phone', 'email', 'note'] as const
  if (!fields.some((field) => Object.hasOwn(body, field))) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Cần ít nhất một thông tin để cập nhật' } }, 400)
  }

  const contact = await c.env.DB.prepare(
    'SELECT id, name, phone, email, note FROM contacts WHERE id = ? AND owner_user_id = ?',
  ).bind(c.req.param('id'), userId).first<{ id: string; name: string; phone: string | null; email: string | null; note: string | null }>()
  if (!contact) return c.json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Không tìm thấy danh bạ' } }, 404)

  const name = body.name === undefined ? contact.name : typeof body.name === 'string' ? body.name.trim() : ''
  const normalizeOptionalText = (value: unknown, current: string | null) => {
    if (value === undefined) return current
    if (value === null) return null
    return typeof value === 'string' ? value.trim() || null : undefined
  }
  const phone = normalizeOptionalText(body.phone, contact.phone)
  const email = normalizeOptionalText(body.email, contact.email)
  const note = normalizeOptionalText(body.note, contact.note)
  if (
    !name
    || (body.phone !== undefined && phone === undefined)
    || (body.email !== undefined && email === undefined)
    || (body.note !== undefined && note === undefined)
  ) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Tên danh bạ là bắt buộc; điện thoại, email và ghi chú phải là văn bản' } }, 400)
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Email không hợp lệ' } }, 400)
  }

  const result = await c.env.DB.prepare(`
    UPDATE contacts
    SET name = ?, phone = ?, email = ?, note = ?, updated_at = datetime('now')
    WHERE id = ? AND owner_user_id = ?
  `).bind(name, phone, email, note, contact.id, userId).run()
  if (!result.meta.changes) return c.json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Không tìm thấy danh bạ' } }, 404)
  return c.json({ data: { ok: true } })
})

app.get('/api/debts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare(`
    SELECT d.*, c.name AS contact_name, u.timezone,
      d.interest_rate_tenths / 10.0 AS interest_rate,
      COALESCE(p.paid_amount, 0) AS paid_amount,
      MAX(0, d.amount + COALESCE(b.principal_delta, 0)) AS principal_remaining,
      MAX(0, COALESCE(b.interest_delta, 0)) AS interest_remaining,
      MAX(0, d.amount + COALESCE(b.principal_delta, 0)) + MAX(0, COALESCE(b.interest_delta, 0)) AS remaining_amount,
      CASE WHEN d.amount + COALESCE(b.interest_accrued, 0) = 0 THEN 100
        ELSE ROUND(COALESCE(p.paid_amount, 0) * 100.0 / (d.amount + COALESCE(b.interest_accrued, 0)), 1) END AS progress_percent,
      ri.id AS next_installment_id, ri.period_key AS next_installment_period,
      ri.due_date AS next_installment_due_date, ri.expected_amount AS next_installment_amount,
      ri.paid_amount AS next_installment_paid_amount
    FROM debts d
    JOIN contacts c ON c.id = d.contact_id
    JOIN users u ON u.id = d.owner_user_id
    LEFT JOIN (SELECT debt_id, SUM(amount) AS paid_amount FROM payments GROUP BY debt_id) p ON p.debt_id = d.id
    LEFT JOIN (
      SELECT debt_id, SUM(principal_delta) AS principal_delta, SUM(interest_delta) AS interest_delta,
        SUM(CASE WHEN event_type = 'interest_accrual' THEN amount ELSE 0 END) AS interest_accrued
      FROM debt_ledger GROUP BY debt_id
    ) b ON b.debt_id = d.id
    LEFT JOIN repayment_installments ri ON ri.id = (
      SELECT i.id FROM repayment_installments i
      WHERE i.debt_id = d.id AND i.paid_amount < i.expected_amount
      ORDER BY i.due_date ASC LIMIT 1
    ) AND d.repayment_type = 'monthly'
    WHERE d.owner_user_id = ?
    ORDER BY CASE WHEN d.status = 'settled' THEN 1 ELSE 0 END,
      COALESCE(ri.due_date, d.due_date) IS NULL, COALESCE(ri.due_date, d.due_date)
  `).bind(userId).all<Record<string, unknown> & { timezone: string; next_installment_due_date: string | null; next_installment_paid_amount: number | null; next_installment_amount: number | null }>()
  const data = result.results.map((debt) => {
    const today = localDate(new Date(), debt.timezone || 'Asia/Ho_Chi_Minh')
    const dueDate = debt.next_installment_due_date ?? (debt.repayment_type === 'due_date' ? debt.due_date : null)
    const installmentStatus = debt.next_installment_due_date
      ? (debt.next_installment_paid_amount! >= debt.next_installment_amount! ? 'paid'
        : debt.next_installment_due_date < today ? 'overdue'
          : debt.next_installment_due_date === today ? 'due' : 'upcoming')
      : null
    return { ...debt, due_date: dueDate, next_installment_status: installmentStatus }
  })
  return c.json({ data })
})

app.get('/api/history', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare(`
    SELECT l.id, l.debt_id, l.event_type, l.occurred_at, l.period_key, l.amount,
      l.principal_delta, l.interest_delta, l.principal_after, l.interest_after,
      l.interest_rate_tenths, l.note, d.title, d.direction, c.name AS contact_name,
      p.principal_amount, p.interest_amount, p.installment_id,
      i.due_date AS installment_due_date
    FROM debt_ledger l
    JOIN debts d ON d.id = l.debt_id
    JOIN contacts c ON c.id = d.contact_id
    LEFT JOIN payments p ON p.id = l.payment_id
    LEFT JOIN repayment_installments i ON i.id = p.installment_id
    WHERE d.owner_user_id = ?
    ORDER BY l.occurred_at DESC, l.created_at DESC
  `).bind(userId).all()
  return c.json({ data: result.results })
})

app.post('/api/debts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{
    contact_id?: string
    direction?: string
    title?: string
    amount?: number
    due_date?: string | null
    note?: string
    interest_method?: InterestMethod
    interest_rate?: number
    interest_cycle?: InterestCycle
    repayment_type?: typeof REPAYMENT_TYPES[number]
    monthly_due_day?: number
    monthly_amount?: number
  }>(c)
  const method = body.interest_method ?? 'none'
  const cycle = body.interest_cycle ?? 'calendar_month'
  const interest = validInterestSettings(method, body.interest_rate ?? (method === 'none' ? 0 : undefined), cycle)
  const repaymentType = body.repayment_type ?? (body.due_date ? 'due_date' : 'none')
  const dueDate = body.due_date || null
  const validRepayment = REPAYMENT_TYPES.includes(repaymentType)
    && (repaymentType !== 'due_date' || (dueDate !== null && isDateString(dueDate)))
    && (repaymentType !== 'monthly' || (
      Number.isInteger(body.monthly_due_day) && (body.monthly_due_day ?? 0) >= 1 && (body.monthly_due_day ?? 0) <= 31
      && Number.isSafeInteger(body.monthly_amount) && (body.monthly_amount ?? 0) > 0
    ))
  if (!body.contact_id || !body.title?.trim() || typeof body.amount !== 'number' || !Number.isSafeInteger(body.amount) || body.amount <= 0 || !['owed_to_user', 'owed_by_user'].includes(body.direction ?? '') || !interest || !validRepayment) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Cần người, chiều khoản nợ, tiêu đề và số tiền hợp lệ' } }, 400)
  }
  const contact = await c.env.DB.prepare('SELECT id FROM contacts WHERE id = ? AND owner_user_id = ?').bind(body.contact_id, userId).first()
  if (!contact) return c.json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Không tìm thấy danh bạ' } }, 404)
  const user = await c.env.DB.prepare('SELECT timezone FROM users WHERE id = ?').bind(userId).first<{ timezone: string }>()
  const today = localDate(new Date(), user?.timezone || 'Asia/Ho_Chi_Minh')
  const id = crypto.randomUUID()
  await c.env.DB.prepare(`
    INSERT INTO debts (
      id, owner_user_id, contact_id, direction, title, amount, due_date, note,
      interest_method, interest_rate_tenths, interest_cycle, interest_start_date,
      repayment_type, monthly_due_day, monthly_amount, repayment_start_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    id, userId, body.contact_id, body.direction, body.title.trim(), body.amount,
    repaymentType === 'due_date' ? dueDate : null, body.note ?? null,
    interest.method, interest.rateTenths, interest.cycle, interest.method === 'none' ? null : today,
    repaymentType, repaymentType === 'monthly' ? body.monthly_due_day : null,
    repaymentType === 'monthly' ? body.monthly_amount : null, repaymentType === 'monthly' ? today : null,
  ).run()
  await recordDebtEvent(c.env.DB, {
    debtId: id,
    eventType: 'debt_created',
    occurredAt: today,
    amount: body.amount,
    principalAfter: body.amount,
    interestAfter: 0,
    note: body.title.trim(),
  })
  if (repaymentType === 'monthly') {
    await ensureMonthlyInstallments(c.env.DB, {
      id, amount: body.amount, status: 'open', interest_method: interest.method,
      interest_rate_tenths: interest.rateTenths, interest_cycle: interest.cycle,
      interest_start_date: interest.method === 'none' ? null : today, repayment_type: 'monthly',
      monthly_due_day: body.monthly_due_day!, monthly_amount: body.monthly_amount!, repayment_start_date: today,
    }, today)
  }
  return c.json({ data: { id } }, 201)
})

app.patch('/api/debts/:id', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{
    title?: string
    due_date?: string | null
    note?: string | null
    status?: string
    interest_method?: InterestMethod
    interest_rate?: number
    interest_cycle?: InterestCycle
    repayment_type?: typeof REPAYMENT_TYPES[number]
    monthly_due_day?: number | null
    monthly_amount?: number | null
  }>(c)
  if (body.status && !['open', 'partial', 'settled', 'cancelled'].includes(body.status)) return c.json({ error: { code: 'INVALID_STATUS', message: 'Trạng thái không hợp lệ' } }, 400)
  const debt = await c.env.DB.prepare(`
    SELECT d.*, u.timezone FROM debts d JOIN users u ON u.id = d.owner_user_id
    WHERE d.id = ? AND d.owner_user_id = ?
  `).bind(c.req.param('id'), userId).first<DebtSettings & {
    title: string; due_date: string | null; note: string | null; timezone: string
  }>()
  if (!debt) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  if (body.title !== undefined && !body.title.trim()) return c.json({ error: { code: 'INVALID_INPUT', message: 'Tên khoản nợ không được để trống' } }, 400)
  const today = localDate(new Date(), debt.timezone || 'Asia/Ho_Chi_Minh')
  const interestPatchProvided = body.interest_method !== undefined || body.interest_rate !== undefined || body.interest_cycle !== undefined
  const nextMethod = body.interest_method ?? debt.interest_method
  const nextCycle = body.interest_cycle ?? debt.interest_cycle
  const nextRate = body.interest_rate ?? (nextMethod === 'none' ? 0 : debt.interest_rate_tenths / 10)
  const nextInterest = validInterestSettings(nextMethod, nextRate, nextCycle)
  if (interestPatchProvided && !nextInterest) return c.json({ error: { code: 'INVALID_INTEREST', message: 'Lãi suất phải từ 0,1% đến 100% và tăng theo bước 0,1%' } }, 400)
  const interestChanged = Boolean(nextInterest && (
    nextInterest.method !== debt.interest_method
    || nextInterest.rateTenths !== debt.interest_rate_tenths
    || nextInterest.cycle !== debt.interest_cycle
  ))
  const nextInterestStart = nextInterest?.method === 'none'
    ? null
    : interestChanged && (debt.interest_method === 'none' || nextCycle !== debt.interest_cycle)
      ? today
      : debt.interest_start_date

  const planPatchProvided = body.repayment_type !== undefined || body.monthly_due_day !== undefined
    || body.monthly_amount !== undefined || body.due_date !== undefined
  const nextDueDate = body.due_date === undefined ? debt.due_date : body.due_date || null
  const nextRepaymentType = body.repayment_type ?? (
    body.due_date === undefined ? debt.repayment_type : nextDueDate ? 'due_date' : 'none'
  )
  const nextMonthlyDay = body.monthly_due_day === undefined ? debt.monthly_due_day : body.monthly_due_day
  const nextMonthlyAmount = body.monthly_amount === undefined ? debt.monthly_amount : body.monthly_amount
  const validRepayment = REPAYMENT_TYPES.includes(nextRepaymentType)
    && (nextRepaymentType !== 'due_date' || (nextDueDate !== null && isDateString(nextDueDate)))
    && (nextRepaymentType !== 'monthly' || (
      Number.isInteger(nextMonthlyDay) && (nextMonthlyDay ?? 0) >= 1 && (nextMonthlyDay ?? 0) <= 31
      && Number.isSafeInteger(nextMonthlyAmount) && (nextMonthlyAmount ?? 0) > 0
    ))
  if (planPatchProvided && !validRepayment) return c.json({ error: { code: 'INVALID_REPAYMENT_PLAN', message: 'Hạn trả hoặc lịch góp hàng tháng không hợp lệ' } }, 400)
  if (body.due_date && !isDateString(body.due_date)) return c.json({ error: { code: 'INVALID_DATE', message: 'Ngày hạn không hợp lệ' } }, 400)
  const planChanged = Boolean(planPatchProvided && (
    nextRepaymentType !== debt.repayment_type || nextDueDate !== debt.due_date
    || nextMonthlyDay !== debt.monthly_due_day || nextMonthlyAmount !== debt.monthly_amount
  ))
  const nextRepaymentStart = nextRepaymentType === 'monthly'
    ? (planChanged ? today : debt.repayment_start_date)
    : null
  const updated = await c.env.DB.prepare(`
    UPDATE debts SET
      title = ?, due_date = ?, note = ?, status = ?,
      interest_method = ?, interest_rate_tenths = ?, interest_cycle = ?, interest_start_date = ?,
      repayment_type = ?, monthly_due_day = ?, monthly_amount = ?, repayment_start_date = ?,
      updated_at = datetime('now')
    WHERE id = ? AND owner_user_id = ?
  `).bind(
    body.title === undefined ? debt.title : body.title.trim(),
    nextRepaymentType === 'due_date' ? nextDueDate : null,
    body.note === undefined ? debt.note : body.note,
    body.status ?? debt.status,
    nextInterest?.method ?? debt.interest_method,
    nextInterest?.rateTenths ?? debt.interest_rate_tenths,
    nextInterest?.cycle ?? debt.interest_cycle,
    nextInterestStart,
    nextRepaymentType,
    nextRepaymentType === 'monthly' ? nextMonthlyDay : null,
    nextRepaymentType === 'monthly' ? nextMonthlyAmount : null,
    nextRepaymentStart,
    debt.id,
    userId,
  ).run()
  if (!updated.meta.changes) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  const balance = await getDebtBalance(c.env.DB, debt.id)
  if (interestChanged && nextInterest) {
    await recordDebtEvent(c.env.DB, {
      debtId: debt.id,
      eventType: 'interest_settings_changed',
      occurredAt: today,
      principalAfter: balance.principal,
      interestAfter: balance.interest,
      interestRateTenths: nextInterest.rateTenths,
      note: nextInterest.method === 'none' ? 'Đã tắt lãi' : `Đổi sang ${nextInterest.method === 'simple' ? 'lãi đơn' : 'lãi kép'} ${nextInterest.rateTenths / 10}%`,
    })
  }
  if (planChanged) {
    await c.env.DB.prepare(`
      DELETE FROM repayment_installments
      WHERE debt_id = ? AND paid_amount = 0 AND due_date >= ?
    `).bind(debt.id, today).run()
    await recordDebtEvent(c.env.DB, {
      debtId: debt.id,
      eventType: 'repayment_plan_changed',
      occurredAt: today,
      principalAfter: balance.principal,
      interestAfter: balance.interest,
      note: nextRepaymentType === 'monthly'
        ? `Lịch góp ngày ${nextMonthlyDay}, ${nextMonthlyAmount} VND/tháng`
        : nextRepaymentType === 'due_date' ? `Hạn tất toán ${nextDueDate}` : 'Đã tắt lịch trả',
    })
    if (nextRepaymentType === 'monthly') {
      await ensureMonthlyInstallments(c.env.DB, {
        ...debt,
        repayment_type: 'monthly',
        monthly_due_day: nextMonthlyDay!,
        monthly_amount: nextMonthlyAmount!,
        repayment_start_date: today,
      }, today)
    }
  }
  return c.json({ data: { ok: true } })
})

app.get('/api/debts/:id/installments', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const debt = await c.env.DB.prepare(`
    SELECT u.timezone FROM debts d JOIN users u ON u.id = d.owner_user_id
    WHERE d.id = ? AND d.owner_user_id = ?
  `).bind(c.req.param('id'), userId).first<{ timezone: string }>()
  if (!debt) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  const today = localDate(new Date(), debt.timezone || 'Asia/Ho_Chi_Minh')
  const rows = await c.env.DB.prepare(`
    SELECT i.id, i.period_key, i.due_date, i.expected_amount, i.paid_amount,
      i.expected_amount - i.paid_amount AS remaining_amount
    FROM repayment_installments i
    JOIN debts d ON d.id = i.debt_id
    WHERE i.debt_id = ? AND d.owner_user_id = ? AND i.paid_amount < i.expected_amount
    ORDER BY i.due_date ASC LIMIT 60
  `).bind(c.req.param('id'), userId).all<{ id: string; period_key: string; due_date: string; expected_amount: number; paid_amount: number; remaining_amount: number }>()
  return c.json({ data: rows.results.map((row) => ({
    ...row,
    status: row.due_date < today ? 'overdue' : row.due_date === today ? 'due' : 'upcoming',
  })) })
})

app.get('/api/debts/:id/payments', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare('SELECT p.* FROM payments p JOIN debts d ON d.id = p.debt_id WHERE p.debt_id = ? AND d.owner_user_id = ? ORDER BY p.paid_at DESC').bind(c.req.param('id'), userId).all()
  return c.json({ data: result.results })
})

app.post('/api/debts/:id/payments', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{
    amount?: number
    principal_amount?: number
    interest_amount?: number
    allocation?: 'principal' | 'interest' | 'split'
    installment_id?: string | null
    paid_at?: string
    note?: string
  }>(c)
  if (typeof body.amount !== 'number' || !Number.isSafeInteger(body.amount) || body.amount <= 0) return c.json({ error: { code: 'INVALID_INPUT', message: 'Số tiền thanh toán phải là số nguyên dương' } }, 400)
  const debt = await c.env.DB.prepare(`
    SELECT d.*, u.timezone FROM debts d JOIN users u ON u.id = d.owner_user_id
    WHERE d.id = ? AND d.owner_user_id = ?
  `).bind(c.req.param('id'), userId).first<DebtSettings & { timezone: string; created_at: string }>()
  if (!debt) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  if (debt.status === 'settled' || debt.status === 'cancelled') return c.json({ error: { code: 'DEBT_CLOSED', message: 'Khoản nợ đã đóng' } }, 400)
  const today = localDate(new Date(), debt.timezone || 'Asia/Ho_Chi_Minh')
  await accrueInterest(c.env.DB, debt, today)
  const paymentDate = body.paid_at || today
  if (!isDateString(paymentDate) || paymentDate > today || paymentDate < debt.created_at.slice(0, 10)) {
    return c.json({ error: { code: 'INVALID_DATE', message: 'Ngày thanh toán phải hợp lệ và không nằm trong tương lai' } }, 400)
  }
  const balance = await getDebtBalance(c.env.DB, debt.id)
  const allocation = body.allocation ?? 'principal'
  let principalAmount = body.amount
  let interestAmount = 0
  if (allocation === 'interest') {
    principalAmount = 0
    interestAmount = body.amount
  } else if (allocation === 'split') {
    principalAmount = body.principal_amount ?? -1
    interestAmount = body.interest_amount ?? -1
  } else if (allocation !== 'principal') {
    return c.json({ error: { code: 'INVALID_ALLOCATION', message: 'Cách phân bổ thanh toán không hợp lệ' } }, 400)
  }
  if (!Number.isSafeInteger(principalAmount) || principalAmount < 0
    || !Number.isSafeInteger(interestAmount) || interestAmount < 0
    || principalAmount + interestAmount !== body.amount) {
    return c.json({ error: { code: 'INVALID_ALLOCATION', message: 'Phần gốc và lãi phải là số nguyên không âm, tổng bằng số tiền trả' } }, 400)
  }
  if (principalAmount > balance.principal || interestAmount > balance.interest) {
    return c.json({ error: { code: 'PAYMENT_TOO_LARGE', message: 'Phân bổ vượt quá phần gốc hoặc lãi còn lại' } }, 400)
  }
  let installment: { id: string; expected_amount: number; paid_amount: number } | null = null
  if (body.installment_id) {
    installment = await c.env.DB.prepare(`
      SELECT i.id, i.expected_amount, i.paid_amount
      FROM repayment_installments i
      JOIN debts d ON d.id = i.debt_id
      WHERE i.id = ? AND i.debt_id = ? AND d.owner_user_id = ?
    `).bind(body.installment_id, debt.id, userId).first()
    if (!installment) return c.json({ error: { code: 'INSTALLMENT_NOT_FOUND', message: 'Không tìm thấy kỳ góp này' } }, 404)
    if (body.amount > installment.expected_amount - installment.paid_amount) {
      return c.json({ error: { code: 'PAYMENT_TOO_LARGE', message: 'Số tiền vượt quá phần còn lại của kỳ góp' } }, 400)
    }
  }
  const nextPrincipal = balance.principal - principalAmount
  const nextInterest = balance.interest - interestAmount
  const nextRemaining = nextPrincipal + nextInterest
  const paymentId = crypto.randomUUID()
  const newStatus = nextRemaining === 0 ? 'settled' : 'partial'
  const statements = [
    c.env.DB.prepare(`
      INSERT INTO payments (id, debt_id, amount, paid_at, note, principal_amount, interest_amount, installment_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(paymentId, debt.id, body.amount, paymentDate, body.note ?? null, principalAmount, interestAmount, installment?.id ?? null),
    c.env.DB.prepare(`
      INSERT INTO debt_ledger (
        id, debt_id, event_type, occurred_at, amount, principal_delta, interest_delta,
        principal_after, interest_after, payment_id, note
      ) VALUES (?, ?, 'payment', ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      crypto.randomUUID(), debt.id, paymentDate, body.amount, -principalAmount, -interestAmount,
      nextPrincipal, nextInterest, paymentId, body.note ?? null,
    ),
    c.env.DB.prepare("UPDATE debts SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(newStatus, debt.id),
  ]
  if (installment) {
    statements.push(c.env.DB.prepare(`
      UPDATE repayment_installments SET paid_amount = paid_amount + ? WHERE id = ?
    `).bind(body.amount, installment.id))
  }
  await c.env.DB.batch(statements)
  return c.json({ data: { remaining_amount: nextRemaining, principal_remaining: nextPrincipal, interest_remaining: nextInterest, status: newStatus } }, 201)
})

app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint không tồn tại' } }, 404))
app.onError((error, c) => { console.error(error); return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Đã xảy ra lỗi máy chủ' } }, 500) })

export default {
  fetch: app.fetch,
  scheduled: (_controller: ScheduledController, env: Bindings) => runScheduledTasks(env.DB),
}
