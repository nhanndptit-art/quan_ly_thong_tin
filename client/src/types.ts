export type DebtDirection = 'owed_to_user' | 'owed_by_user'
export type DebtStatus = 'open' | 'partial' | 'settled' | 'cancelled'
export type InterestMethod = 'none' | 'simple' | 'compound'
export type InterestCycle = 'calendar_month' | 'anniversary'
export type RepaymentType = 'none' | 'due_date' | 'monthly'
export type InstallmentStatus = 'upcoming' | 'due' | 'overdue'
export type HistoryEventType = 'debt_created' | 'interest_accrual' | 'payment' | 'interest_settings_changed' | 'repayment_plan_changed'

export interface User {
  id: string
  username: string
  email: string
  full_name: string
}

export interface Contact {
  id: string
  name: string
  phone?: string | null
  email?: string | null
  note?: string | null
}

export interface Debt {
  id: string
  contact_id: string
  contact_name: string
  direction: DebtDirection
  title: string
  amount: number
  paid_amount: number
  remaining_amount: number
  progress_percent: number
  due_date?: string | null
  status: DebtStatus
  note?: string | null
  principal_remaining: number
  interest_remaining: number
  interest_method: InterestMethod
  interest_rate: number
  interest_cycle: InterestCycle
  repayment_type: RepaymentType
  monthly_due_day?: number | null
  monthly_amount?: number | null
  next_installment_id?: string | null
  next_installment_period?: string | null
  next_installment_due_date?: string | null
  next_installment_amount?: number | null
  next_installment_paid_amount?: number | null
  next_installment_status?: InstallmentStatus | null
}

export interface Payment { id: string; debt_id: string; amount: number; principal_amount: number; interest_amount: number; paid_at: string; note?: string | null }
export interface Installment {
  id: string
  period_key: string
  due_date: string
  expected_amount: number
  paid_amount: number
  remaining_amount: number
  status: InstallmentStatus
}
export interface HistoryItem {
  id: string
  debt_id: string
  event_type: HistoryEventType
  occurred_at: string
  period_key?: string | null
  amount: number
  principal_delta: number
  interest_delta: number
  principal_after: number
  interest_after: number
  interest_rate_tenths?: number | null
  principal_amount?: number | null
  interest_amount?: number | null
  installment_id?: string | null
  installment_due_date?: string | null
  title: string
  contact_name: string
  direction: DebtDirection
  note?: string | null
}
export interface Summary { receivable: number; payable: number; debt_count: number; settled_count: number }
export interface ApiResponse<T> { data: T; error?: { code: string; message: string } }

export interface LichSuItem {
  thoi_gian: string
  hanh_dong: string
  so_tien: number
  goc_hien_tai: number
  lai_hien_tai: number
}

export interface DebtData {
  tien_goc: number
  tien_lai: number
  lich_su: LichSuItem[]
  thang_cap_nhat_cuoi: string
}

export type ActionType = 'init' | 'auto' | 'pay' | 'other'
