import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Bindings = {
  DB: D1Database
  APP_ENV: string
  CORS_ORIGIN?: string
}

const app = new Hono<{ Bindings: Bindings }>()

app.use('/api/*', (c, next) => cors({
  origin: c.env.CORS_ORIGIN ?? 'http://localhost:5173',
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
})(c, next))

app.get('/api/health', (c) => c.json({ ok: true, environment: c.env.APP_ENV }))

app.get('/api/debts', async (c) => {
  const result = await c.env.DB.prepare(
    'SELECT id, title, principal_amount, interest_rate, status, created_at, updated_at FROM debts ORDER BY updated_at DESC',
  ).all()

  return c.json({ data: result.results })
})

app.notFound((c) => c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint không tồn tại' } }, 404))

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Đã xảy ra lỗi máy chủ' } }, 500)
})

export default app
