import {
  Clock01Icon,
  LayoutGridIcon,
  Moon02Icon,
  RotateCcwIcon,
  Sun02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useCallback, useEffect, useState } from 'react'

import { HistoryPage } from '@/components/HistoryPage'
import { OverviewPage } from '@/components/OverviewPage'
import { GlassButton, GlassTabs, setGlassTempo } from '@/components/liquid-glass'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import { useTheme, warmTheme } from '@/theme'
import type { DebtData } from '@/types'

type PageKey = 'overview' | 'history'

setGlassTempo('quick')

export default function App() {
  const [page, setPage] = useState<PageKey>('overview')
  const [data, setData] = useState<DebtData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [theme, setTheme] = useTheme()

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
        toast.success('Đã cập nhật dữ liệu mới nhất', {
          description: `Kỳ ${json.thang_cap_nhat_cuoi} · ${json.lich_su.length} bản ghi`,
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

  const statusText = error
    ? 'Lỗi tải dữ liệu'
    : data
      ? (() => {
          const [y, m] = data.thang_cap_nhat_cuoi.split('-')
          return `Cập nhật ${m}/${y}`
        })()
      : 'Đang tải…'

  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Minimalist Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          {/* Brand: DebtTracker v1.2 (Live badge removed) */}
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt=""
              className="size-8 rounded-lg shadow-xs"
            />
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-[-0.01em]">DebtTracker</span>
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
                v1.2
              </span>
            </div>
          </div>

          {/* Center Navigation: GlassTabs */}
          <div className="order-3 flex w-full justify-center md:order-2 md:w-auto">
            <GlassTabs
              aria-label="Điều hướng chính"
              size="md"
              value={page}
              onValueChange={setPage}
              options={[
                {
                  value: 'overview',
                  label: 'Tổng quan',
                  icon: <HugeiconsIcon icon={LayoutGridIcon} />,
                },
                {
                  value: 'history',
                  label: (
                    <span className="inline-flex items-center gap-1.5">
                      <span>Lịch sử biến động</span>
                      <span className="rounded-full bg-[var(--accent)] px-1.5 py-px font-mono text-[10px] font-semibold text-white">
                        {data ? data.lich_su.length : '—'}
                      </span>
                    </span>
                  ),
                  icon: <HugeiconsIcon icon={Clock01Icon} />,
                },
              ]}
            />
          </div>

          {/* Right Controls: 40px row (md), 8px gap */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            <GlassButton
              size="md"
              icon={<HugeiconsIcon icon={RotateCcwIcon} />}
              iconPosition="start"
              onClick={() => loadData(true)}
            >
              <span className="hidden sm:inline">Làm mới</span>
            </GlassButton>

            <GlassButton
              size="md"
              aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              icon={<HugeiconsIcon icon={theme === 'dark' ? Sun02Icon : Moon02Icon} />}
              iconPosition="start"
              onPointerEnter={warmTheme}
              onFocus={warmTheme}
              onClick={(event) => setTheme(nextTheme, event.currentTarget)}
            >
              <span className="hidden sm:inline">{theme === 'dark' ? 'Sáng' : 'Tối'}</span>
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-9">
        {page === 'overview' ? (
          <OverviewPage data={data} error={error} />
        ) : (
          <HistoryPage data={data} error={error} />
        )}
      </main>

      {/* Minimalist Read-Only Footer */}
      <footer className="border-t border-[var(--border-hairline)] py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-[var(--text-muted)] sm:px-8">
          <span className="font-mono">DebtTracker v1.2 · Chế độ chỉ đọc</span>
          <span className="font-mono">{statusText}</span>
        </div>
      </footer>

      <GlassToaster
        side="bottom"
        align="end"
        title="Thông báo"
        labels={{ less: 'Thu gọn', clear: 'Xóa hết' }}
      />
    </div>
  )
}
