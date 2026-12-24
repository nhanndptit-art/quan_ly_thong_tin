import type { ApiResponse, Contact, Debt, HistoryItem, Installment, InterestCycle, InterestMethod, RepaymentType, Summary, User } from '@/types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:8787'
const AUTH_TOKEN_KEY = 'quanly_auth_token'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set('Content-Type', 'application/json')
  const token = localStorage.getItem(AUTH_TOKEN_KEY)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, credentials: 'include', headers })
  const payload = await response.json() as ApiResponse<T>
  if (!response.ok) throw new Error(payload.error?.message ?? 'Không thể kết nối máy chủ')
  return payload.data
}

export const api = {
  register: async (input: { username: string; full_name: string; email: string; password: string }) => {
    const result = await request<{ user: User; token: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify(input) })
    localStorage.setItem(AUTH_TOKEN_KEY, result.token)
    return { user: result.user }
  },
  login: async (email: string, password: string) => {
    const result = await request<{ user: User; token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    localStorage.setItem(AUTH_TOKEN_KEY, result.token)
    return { user: result.user }
  },
  logout: async () => {
    const result = await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' })
    localStorage.removeItem(AUTH_TOKEN_KEY)
    return result
  },
  me: () => request<User>('/api/me'), summary: () => request<Summary>('/api/summary'), contacts: () => request<Contact[]>('/api/contacts'),
  createContact: (input: Pick<Contact, 'name' | 'phone' | 'email' | 'note'>) => request<{ id: string }>('/api/contacts', { method: 'POST', body: JSON.stringify(input) }),
  updateContact: (id: string, input: Pick<Contact, 'name' | 'phone' | 'email' | 'note'>) => request<{ ok: boolean }>(`/api/contacts/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  debts: () => request<Debt[]>('/api/debts'), history: () => request<HistoryItem[]>('/api/history'),
  installments: (id: string) => request<Installment[]>(`/api/debts/${id}/installments`),
  createDebt: (input: {
    contact_id: string
    direction: Debt['direction']
    title: string
    amount: number
    due_date?: string | null
    note?: string
    interest_method: InterestMethod
    interest_rate: number
    interest_cycle: InterestCycle
    repayment_type: RepaymentType
    monthly_due_day?: number
    monthly_amount?: number
  }) => request<{ id: string }>('/api/debts', { method: 'POST', body: JSON.stringify(input) }),
  updateDebt: (id: string, input: Partial<Pick<Debt, 'title' | 'due_date' | 'note' | 'status' | 'interest_method' | 'interest_rate' | 'interest_cycle' | 'repayment_type' | 'monthly_due_day' | 'monthly_amount'>>) => request<{ ok: boolean }>(`/api/debts/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  addPayment: (id: string, input: {
    amount: number
    principal_amount?: number
    interest_amount?: number
    allocation: 'principal' | 'interest' | 'split'
    installment_id?: string | null
    paid_at?: string
    note?: string
  }) => request<{ remaining_amount: number; principal_remaining: number; interest_remaining: number; status: string }>(`/api/debts/${id}/payments`, { method: 'POST', body: JSON.stringify(input) }),
}

export const formatMoney = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
