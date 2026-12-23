export type DebtDirection = 'owed_to_user' | 'owed_by_user'
export type DebtStatus = 'open' | 'partial' | 'settled' | 'cancelled'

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
}

export interface Payment { id: string; debt_id: string; amount: number; paid_at: string; note?: string | null }
export interface HistoryItem extends Payment { title: string; contact_name: string; direction: DebtDirection }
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
