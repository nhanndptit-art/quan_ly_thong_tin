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
