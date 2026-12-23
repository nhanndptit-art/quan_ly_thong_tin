import { Clock01Icon, LayoutGridIcon, RotateCcwIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

import { HistoryPage } from '@/components/HistoryPage'
import { OverviewPage } from '@/components/OverviewPage'
import { GlassBadge, GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import type { DebtData } from '@/types'

type PageKey = 'overview' | 'history'

const MOBILE_QUERY = '(max-width: 759px)'
const subscribeMobile = (cb: () => void) => {
  const mql = matchMedia(MOBILE_QUERY)
  mql.addEventListener('change', cb)
  return () => mql.removeEventListener('change', cb)
}

export default function App() {
  const [page, setPage] = useState<PageKey>('overview')
  const [data, setData] = useState<DebtData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    () => matchMedia(MOBILE_QUERY).matches,
    () => false,
  )

  const loadData = useCallback(async (notify = false) => {
    const url = `./data_no.json?t=${Date.now()}`
    try {
      const res = await fetch(url)
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} – không tìm thấy data_no.json`)
      }
      const json: DebtData = await res.json()
      setData(json)
      setError(null)
      if (notify) {
        toast.success('Đã làm mới dữ liệu', {
          description: `Cập nhật kỳ ${json.thang_cap_nhat_cuoi} · ${json.lich_su.length} bản ghi`,
        })
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      console.error('[DebtTracker]', err)
      setError(message)
      if (notify) {
        toast.error('Không thể làm mới dữ liệu', { description: message })
      }
    }
  }, [])

  useEffect(() => {
    void loadData(false)
  }, [loadData])

  const footerText = error
    ? 'Lỗi tải dữ liệu'
    : data
      ? (() => {
          const [y, m] = data.thang_cap_nhat_cuoi.split('-')
          return `Cập nhật: ${m}/${y}`
        })()
      : 'Đang tải...'

  const navOptions = [
    {
      value: 'overview' as const,
      label: 'Tổng quan',
      icon: <HugeiconsIcon icon={LayoutGridIcon} />,
    },
    {
      value: 'history' as const,
      label: (
        <span className="inline-flex items-center gap-2">
          <span>Lịch sử biến động</span>
          <span className="rounded-full bg-[#7c5cfc] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
            {data ? data.lich_su.length : '—'}
          </span>
        </span>
      ),
      icon: <HugeiconsIcon icon={Clock01Icon} />,
    },
  ]

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#0d0f1a] text-[#e8eaf6] md:flex-row">
      {/* Plain sidebar / mobile header */}
      <aside className="flex shrink-0 flex-col border-b border-white/[0.08] bg-[#131629] md:w-[280px] md:border-r md:border-b-0">
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-5 md:pt-7 md:pb-5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-[#7c5cfc] text-base shadow-[0_0_18px_rgba(124,92,252,0.3)]">
              💳
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold tracking-[0.02em] text-[#e8eaf6]">
                  DebtTracker
                </span>
                <GlassBadge className="bg-[#7c5cfc] text-white" dotColor="#22d3a4">
                  Live
                </GlassBadge>
              </div>
              <div className="mt-0.5 font-mono text-[11px] tracking-[0.04em] text-[#5b678d]">
                v1.0 · READ-ONLY
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-3 md:py-5">
          <GlassTabs
            aria-label="Điều hướng trang"
            orientation={isMobile ? 'horizontal' : 'vertical'}
            size="lg"
            value={page}
            onValueChange={setPage}
            options={navOptions}
            className="w-full"
          />
        </nav>

        <div className="hidden border-t border-white/[0.08] px-5 py-4 md:block">
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#5b678d]">
            <span className="dot-live size-[7px] shrink-0 rounded-full bg-[#22d3a4]" />
            <span>{footerText}</span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-h-0 flex-1 overflow-y-auto px-5 py-6 md:px-10 md:py-9">
        <div className="mx-auto flex max-w-5xl flex-col gap-7">
          <header className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="font-mono text-[11px] tracking-[0.1em] text-[#7c5cfc] uppercase">
                {page === 'overview' ? 'TỔNG QUAN' : 'LỊCH SỬ'}
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[#e8eaf6]">
                {page === 'overview' ? 'Chi tiết khoản nợ' : 'Biến động & Thanh toán'}
              </h1>
            </div>

            <GlassButton
              size="md"
              material="tinted"
              className="border border-white/15 bg-white/10 text-white"
              icon={<HugeiconsIcon icon={RotateCcwIcon} />}
              iconPosition="start"
              onClick={() => loadData(true)}
            >
              Làm mới
            </GlassButton>
          </header>

          {page === 'overview' ? (
            <OverviewPage data={data} error={error} />
          ) : (
            <HistoryPage data={data} error={error} />
          )}
        </div>
      </main>

      <GlassToaster
        side="bottom"
        align="end"
        title="Thông báo"
        labels={{ less: 'Thu gọn', clear: 'Xóa hết' }}
      />
    </div>
  )
}
