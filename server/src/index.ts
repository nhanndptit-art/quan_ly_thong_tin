import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import type { Context } from 'hono'

type Bindings = { DB: D1Database; APP_ENV: string; CORS_ORIGIN?: string }
type AppContext = Context<{ Bindings: Bindings }>

const app = new Hono<{ Bindings: Bindings }>()

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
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
  const passwordHash = `sha256:${await sha256(body.password)}`
  const user = await c.env.DB.prepare('SELECT id, username, email, full_name FROM users WHERE email = ? AND password_hash = ?')
    .bind(body.email.trim().toLowerCase(), passwordHash).first<{ id: string; username: string; email: string; full_name: string }>()
  if (!user) return c.json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu không đúng' } }, 401)
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString()
  await c.env.DB.prepare('INSERT INTO sessions (id, token_hash, user_id, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), await sha256(token), user.id, expiresAt).run()
  setCookie(c, 'quanly_session', token, { httpOnly: true, sameSite: 'Lax', secure: c.env.APP_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 })
  return c.json({ data: { user, token } })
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
      COALESCE(SUM(CASE WHEN d.direction = 'owed_to_user' THEN d.amount - COALESCE(p.paid, 0) ELSE 0 END), 0) AS receivable,
      COALESCE(SUM(CASE WHEN d.direction = 'owed_by_user' THEN d.amount - COALESCE(p.paid, 0) ELSE 0 END), 0) AS payable,
      COUNT(d.id) AS debt_count,
      SUM(CASE WHEN d.status = 'settled' THEN 1 ELSE 0 END) AS settled_count
    FROM debts d
    LEFT JOIN (SELECT debt_id, SUM(amount) AS paid FROM payments GROUP BY debt_id) p ON p.debt_id = d.id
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

app.get('/api/debts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare(`
    SELECT d.*, c.name AS contact_name, COALESCE(p.paid_amount, 0) AS paid_amount,
      d.amount - COALESCE(p.paid_amount, 0) AS remaining_amount,
      CASE WHEN d.amount = 0 THEN 100 ELSE ROUND(COALESCE(p.paid_amount, 0) * 100.0 / d.amount, 1) END AS progress_percent
    FROM debts d
    JOIN contacts c ON c.id = d.contact_id
    LEFT JOIN (SELECT debt_id, SUM(amount) AS paid_amount FROM payments GROUP BY debt_id) p ON p.debt_id = d.id
    WHERE d.owner_user_id = ? ORDER BY CASE WHEN d.status = 'settled' THEN 1 ELSE 0 END, d.due_date IS NULL, d.due_date
  `).bind(userId).all()
  return c.json({ data: result.results })
})

app.get('/api/history', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const result = await c.env.DB.prepare("SELECT p.*, d.title, d.direction, c.name AS contact_name FROM payments p JOIN debts d ON d.id = p.debt_id JOIN contacts c ON c.id = d.contact_id WHERE d.owner_user_id = ? ORDER BY p.paid_at DESC, p.created_at DESC").bind(userId).all()
  return c.json({ data: result.results })
})

app.post('/api/debts', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{ contact_id?: string; direction?: string; title?: string; amount?: number; due_date?: string; note?: string }>(c)
  if (!body.contact_id || !body.title?.trim() || typeof body.amount !== 'number' || !Number.isInteger(body.amount) || body.amount <= 0 || !['owed_to_user', 'owed_by_user'].includes(body.direction ?? '')) {
    return c.json({ error: { code: 'INVALID_INPUT', message: 'Cần người, chiều khoản nợ, tiêu đề và số tiền hợp lệ' } }, 400)
  }
  const contact = await c.env.DB.prepare('SELECT id FROM contacts WHERE id = ? AND owner_user_id = ?').bind(body.contact_id, userId).first()
  if (!contact) return c.json({ error: { code: 'CONTACT_NOT_FOUND', message: 'Không tìm thấy danh bạ' } }, 404)
  const id = crypto.randomUUID()
  await c.env.DB.prepare('INSERT INTO debts (id, owner_user_id, contact_id, direction, title, amount, due_date, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, userId, body.contact_id, body.direction, body.title.trim(), body.amount, body.due_date ?? null, body.note ?? null).run()
  return c.json({ data: { id } }, 201)
})

app.patch('/api/debts/:id', async (c) => {
  const { userId, response } = await requireUser(c)
  if (!userId) return response as Response
  const body = await readJson<{ title?: string; due_date?: string | null; note?: string | null; status?: string }>(c)
  if (body.status && !['open', 'partial', 'settled', 'cancelled'].includes(body.status)) return c.json({ error: { code: 'INVALID_STATUS', message: 'Trạng thái không hợp lệ' } }, 400)
  const result = await c.env.DB.prepare("UPDATE debts SET title = COALESCE(?, title), due_date = ?, note = ?, status = COALESCE(?, status), updated_at = datetime('now') WHERE id = ? AND owner_user_id = ?")
    .bind(body.title?.trim() ?? null, body.due_date ?? null, body.note ?? null, body.status ?? null, c.req.param('id'), userId).run()
  if (!result.meta.changes) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  return c.json({ data: { ok: true } })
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
  const body = await readJson<{ amount?: number; paid_at?: string; note?: string }>(c)
  if (typeof body.amount !== 'number' || !Number.isInteger(body.amount) || body.amount <= 0) return c.json({ error: { code: 'INVALID_INPUT', message: 'Số tiền thanh toán phải là số nguyên dương' } }, 400)
  const debt = await c.env.DB.prepare('SELECT amount FROM debts WHERE id = ? AND owner_user_id = ?').bind(c.req.param('id'), userId).first<{ amount: number }>()
  if (!debt) return c.json({ error: { code: 'DEBT_NOT_FOUND', message: 'Không tìm thấy khoản nợ' } }, 404)
  const paid = await c.env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE debt_id = ?').bind(c.req.param('id')).first<{ total: number }>()
  const nextPaid = (paid?.total ?? 0) + body.amount
  if (nextPaid > debt.amount) return c.json({ error: { code: 'PAYMENT_TOO_LARGE', message: 'Tổng thanh toán vượt quá khoản nợ' } }, 400)
  await c.env.DB.prepare('INSERT INTO payments (id, debt_id, amount, paid_at, note) VALUES (?, ?, ?, ?, ?)').bind(crypto.randomUUID(), c.req.param('id'), body.amount, body.paid_at ?? new Date().toISOString(), body.note ?? null).run()
  await c.env.DB.prepare("UPDATE debts SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(nextPaid === debt.amount ? 'settled' : 'partial', c.req.param('id')).run()
  return c.json({ data: { remaining_amount: debt.amount - nextPaid, status: nextPaid === debt.amount ? 'settled' : 'partial' } }, 201)
})

app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint không tồn tại' } }, 404))
app.onError((error, c) => { console.error(error); return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Đã xảy ra lỗi máy chủ' } }, 500) })

export default app
