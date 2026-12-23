import {
  ArrowDown02Icon,
  Calendar03Icon,
  ChevronDownIcon,
  FilterResetIcon,
  Flag02Icon,
  Tick02Icon,
  ZapIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMemo, useState } from 'react'

import { GlassStage } from '@/components/GlassStage'
import { GlassButton, GlassCard, GlassCounter, GlassTabs } from '@/components/liquid-glass'
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import type { ActionType, DebtData } from '@/types'
import {
  classifyAction,
  fmt,
  formatMonthLabel,
  formatTime,
  getAvailableMonths,
  getMonthKey,
} from '@/utils'

interface HistoryPageProps {
  data: DebtData | null
  error: string | null
}

type HistoryFilter = 'all' | 'auto' | 'pay'

const nodeConfig: Record<
  ActionType,
  { icon: typeof ZapIcon; badgeBg: string; badgeText: string; label: string }
> = {
  init: {
    icon: Flag02Icon,
    badgeBg: 'bg-[var(--accent-soft)] border-[var(--accent)]/40',
    badgeText: 'text-[var(--accent)]',
    label: 'Khởi tạo',
  },
  auto: {
    icon: ZapIcon,
    badgeBg: 'bg-[var(--warning-soft)] border-[var(--warning)]/40',
    badgeText: 'text-[var(--warning)]',
    label: 'Cộng lãi',
  },
  pay: {
    icon: ArrowDown02Icon,
    badgeBg: 'bg-[var(--positive-soft)] border-[var(--positive)]/40',
    badgeText: 'text-[var(--positive)]',
    label: 'Thanh toán',
  },
  other: {
    icon: Flag02Icon,
    badgeBg: 'bg-[var(--bg-subtle)] border-[var(--border-strong)]',
    badgeText: 'text-[var(--text-secondary)]',
    label: 'Khác',
  },
}

export function HistoryPage({ data, error }: HistoryPageProps) {
  const [typeFilter, setTypeFilter] = useState<HistoryFilter>('all')
  const [monthFilter, setMonthFilter] = useState<string>('all')

  const months = useMemo(() => (data ? getAvailableMonths(data.lich_su) : []), [data])

  if (error) {
    return (
      <div className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-6 py-5 text-sm leading-relaxed text-[var(--danger)]">
        <p className="font-semibold">Không thể tải lịch sử biến động</p>
        <p className="mt-1.5 text-[var(--text-secondary)]">{error}</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-14 text-center text-sm text-[var(--text-muted)]">
        Đang tải dữ liệu từ <code className="font-mono">data_no.json</code>…
      </div>
    )
  }

  const sorted = [...data.lich_su].reverse()
  const filtered = sorted.filter((item) => {
    const matchesMonth = monthFilter === 'all' || getMonthKey(item.thoi_gian) === monthFilter
    const matchesType =
      typeFilter === 'all' || classifyAction(item.hanh_dong, item.so_tien) === typeFilter
    return matchesMonth && matchesType
  })

  const totalLai = filtered
    .filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'auto')
    .reduce((s, x) => s + x.so_tien, 0)
  const totalPay = filtered
    .filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'pay')
    .reduce((s, x) => s + x.so_tien, 0)

  const hasFilter = monthFilter !== 'all' || typeFilter !== 'all'
  const resetFilters = () => {
    setMonthFilter('all')
    setTypeFilter('all')
  }

  return (
    <div className="view-enter flex flex-col gap-6">
      {/* Header & Filter Toolbar (all controls 40px height, >=8px gap) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Lịch sử biến động
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Toàn bộ giao dịch thanh toán và kỳ cộng lãi theo thứ tự mới nhất
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GlassDropdownMenu>
            <GlassDropdownMenuTrigger className="border-[var(--border-strong)] bg-[var(--bg-surface)]/75 text-[var(--text-primary)]">
              <HugeiconsIcon icon={Calendar03Icon} />
              <span>
                {monthFilter === 'all' ? 'Tháng: Tất cả' : formatMonthLabel(monthFilter)}
              </span>
              <HugeiconsIcon icon={ChevronDownIcon} className="opacity-60" />
            </GlassDropdownMenuTrigger>
            <GlassDropdownMenuContent align="end">
              <GlassDropdownMenuItem onSelect={() => setMonthFilter('all')}>
                <HugeiconsIcon
                  icon={Tick02Icon}
                  className={monthFilter === 'all' ? 'opacity-100' : 'opacity-0'}
                />
                <span className="flex-1">Tất cả các tháng</span>
                <span className="ml-3 font-mono text-xs opacity-55">{data.lich_su.length}</span>
              </GlassDropdownMenuItem>
              <GlassDropdownMenuSeparator />
              {months.map((m) => (
                <GlassDropdownMenuItem key={m.key} onSelect={() => setMonthFilter(m.key)}>
                  <HugeiconsIcon
                    icon={Tick02Icon}
                    className={monthFilter === m.key ? 'opacity-100' : 'opacity-0'}
                  />
                  <span className="flex-1">{m.label}</span>
                  <span className="ml-3 font-mono text-xs opacity-55">{m.count}</span>
                </GlassDropdownMenuItem>
              ))}
            </GlassDropdownMenuContent>
          </GlassDropdownMenu>

          <GlassTabs
            aria-label="Lọc loại biến động"
            size="md"
            value={typeFilter}
            onValueChange={setTypeFilter}
            options={[
              { value: 'all', label: 'Tất cả' },
              { value: 'auto', label: 'Cộng lãi' },
              { value: 'pay', label: 'Thanh toán' },
            ]}
          />

          {hasFilter && (
            <GlassButton
              size="md"
              aria-label="Đặt lại bộ lọc"
              icon={<HugeiconsIcon icon={FilterResetIcon} />}
              className="w-10 !px-0"
              onClick={resetFilters}
            />
          )}
        </div>
      </div>

      {/* Filtered Summary Liquid Glass Strip */}
      <GlassStage className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <GlassCard blur={4} className="flex items-center justify-between rounded-2xl px-5 py-4">
            <span className="text-xs font-medium opacity-70">Bản ghi hiển thị</span>
            <span className="font-mono text-lg font-semibold">
              <GlassCounter value={filtered.length} locales="vi-VN" />
            </span>
          </GlassCard>

          <GlassCard blur={4} className="flex items-center justify-between rounded-2xl px-5 py-4">
            <span className="text-xs font-medium opacity-70">Tổng lãi cộng</span>
            <span className="font-mono text-lg font-semibold text-[var(--warning)]">
              +<GlassCounter value={Math.round(totalLai)} locales="vi-VN" /> ₫
            </span>
          </GlassCard>

          <GlassCard blur={4} className="flex items-center justify-between rounded-2xl px-5 py-4">
            <span className="text-xs font-medium opacity-70">Tổng đã thanh toán</span>
            <span className="font-mono text-lg font-semibold text-[var(--positive)]">
              −<GlassCounter value={Math.round(totalPay)} locales="vi-VN" /> ₫
            </span>
          </GlassCard>
        </div>
      </GlassStage>

      {/* Rebuilt Minimalist Ledger Timeline */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="text-sm text-[var(--text-secondary)]">
            Không có bản ghi nào khớp với bộ lọc hiện tại.
          </p>
          <GlassButton size="md" onClick={resetFilters}>
            Xóa bộ lọc
          </GlassButton>
        </div>
      ) : (
        <div className="flex flex-col">
          {filtered.map((item, idx) => {
            const type = classifyAction(item.hanh_dong, item.so_tien)
            const { date, time } = formatTime(item.thoi_gian)
            const cfg = nodeConfig[type]
            const isLast = idx === filtered.length - 1

            return (
              <div
                key={`${item.thoi_gian}-${idx}`}
                className="grid grid-cols-[64px_28px_1fr] gap-x-3 sm:grid-cols-[84px_32px_1fr] sm:gap-x-4"
              >
                {/* Timestamp */}
                <div className="pt-4 text-right font-mono text-[11px] leading-snug text-[var(--text-muted)]">
                  <div>{date}</div>
                  <div className="opacity-75">{time}</div>
                </div>

                {/* Hairline Spine */}
                <div className="flex flex-col items-center">
                  <div
                    className={`relative z-10 mt-3.5 flex size-7 shrink-0 items-center justify-center rounded-full border ${cfg.badgeBg} ${cfg.badgeText}`}
                  >
                    <HugeiconsIcon icon={cfg.icon} className="size-3.5" />
                  </div>
                  {!isLast && (
                    <div className="my-1 min-h-5 w-px flex-1 bg-[var(--border-strong)]" />
                  )}
                </div>

                {/* Minimalist Ledger Card */}
                <div className="pb-3">
                  <article className="interactive-row rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${cfg.badgeBg} ${cfg.badgeText}`}
                          >
                            {cfg.label}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm leading-snug font-medium text-[var(--text-primary)]">
                          {item.hanh_dong}
                        </h3>
                      </div>

                      <div className="shrink-0 text-right">
                        {item.so_tien === 0 ? (
                          <span className="font-mono text-sm font-medium text-[var(--text-muted)]">
                            —
                          </span>
                        ) : type === 'auto' ? (
                          <div className="font-mono text-base font-semibold text-[var(--warning)]">
                            +{fmt(item.so_tien)}
                          </div>
                        ) : type === 'pay' ? (
                          <div className="font-mono text-base font-semibold text-[var(--positive)]">
                            −{fmt(item.so_tien)}
                          </div>
                        ) : (
                          <div className="font-mono text-base font-semibold text-[var(--text-primary)]">
                            {fmt(item.so_tien)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3.5 grid grid-cols-3 gap-3 border-t border-[var(--border-hairline)] pt-3 text-xs">
                      <div>
                        <span className="block text-[11px] text-[var(--text-muted)]">Gốc sau</span>
                        <span className="mt-0.5 block font-mono font-medium text-[var(--text-secondary)]">
                          {fmt(item.goc_hien_tai)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--text-muted)]">Lãi sau</span>
                        <span className="mt-0.5 block font-mono font-medium text-[var(--text-secondary)]">
                          {fmt(item.lai_hien_tai)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-[var(--text-muted)]">Tổng sau</span>
                        <span className="mt-0.5 block font-mono font-medium text-[var(--text-primary)]">
                          {fmt(item.goc_hien_tai + item.lai_hien_tai)}
                        </span>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
