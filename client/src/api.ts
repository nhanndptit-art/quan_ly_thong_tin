import type { ApiResponse, Contact, Debt, HistoryItem, Summary, User } from '@/types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:8787'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers } })
  const payload = await response.json() as ApiResponse<T>
  if (!response.ok) throw new Error(payload.error?.message ?? 'Không thể kết nối máy chủ')
  return payload.data
}

export const api = {
  login: (email: string, password: string) => request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => request<User>('/api/me'), summary: () => request<Summary>('/api/summary'), contacts: () => request<Contact[]>('/api/contacts'),
  createContact: (input: Pick<Contact, 'name' | 'phone' | 'email' | 'note'>) => request<{ id: string }>('/api/contacts', { method: 'POST', body: JSON.stringify(input) }),
  debts: () => request<Debt[]>('/api/debts'), history: () => request<HistoryItem[]>('/api/history'),
  createDebt: (input: { contact_id: string; direction: Debt['direction']; title: string; amount: number; due_date?: string; note?: string }) => request<{ id: string }>('/api/debts', { method: 'POST', body: JSON.stringify(input) }),
  updateDebt: (id: string, input: Partial<Pick<Debt, 'title' | 'due_date' | 'note' | 'status'>>) => request<{ ok: boolean }>(`/api/debts/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
  addPayment: (id: string, input: { amount: number; paid_at?: string; note?: string }) => request<{ remaining_amount: number; status: string }>(`/api/debts/${id}/payments`, { method: 'POST', body: JSON.stringify(input) }),
}

export const formatMoney = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)} ₫`
