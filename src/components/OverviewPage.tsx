import {
  Analytics01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  ChevronDownIcon,
  Coins01Icon,
  Tick02Icon,
  Wallet01Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useMemo, useState } from 'react'

import { GlassStage } from '@/components/GlassStage'
import { GlassCard, GlassCounter } from '@/components/liquid-glass'
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion'
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '@/components/liquid-glass/glass-dropdown-menu'
import type { DebtData } from '@/types'
import {
  classifyAction,
  fmt,
  fmtPct,
  formatMonthLabel,
  getAvailableMonths,
  getMonthKey,
} from '@/utils'

interface OverviewPageProps {
  data: DebtData | null
  error: string | null
}

export function OverviewPage({ data, error }: OverviewPageProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>('latest')

  const months = useMemo(() => (data ? getAvailableMonths(data.lich_su) : []), [data])

  if (error) {
    return (
      <div className="rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-6 py-5 text-sm leading-relaxed text-[var(--danger)]">
        <p className="font-semibold">Không thể tải dữ liệu khoản nợ</p>
        <p className="mt-1.5 text-[var(--text-secondary)]">
          Đảm bảo file <code className="font-mono">data_no.json</code> nằm cùng thư mục gốc và mở qua máy chủ web.
        </p>
        <p className="mt-2 font-mono text-xs opacity-80">{error}</p>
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

  const gocBanDau = data.lich_su[0]?.goc_hien_tai ?? data.tien_goc

  const effectiveHistory =
    selectedMonth === 'latest'
      ? data.lich_su
      : data.lich_su.filter((item) => getMonthKey(item.thoi_gian) <= selectedMonth)

  const snapshot = effectiveHistory[effectiveHistory.length - 1]
  const tienGoc = selectedMonth === 'latest' ? data.tien_goc : (snapshot?.goc_hien_tai ?? data.tien_goc)
  const tienLai = selectedMonth === 'latest' ? data.tien_lai : (snapshot?.lai_hien_tai ?? data.tien_lai)
  const tong = tienGoc + tienLai
  const daTra = Math.max(0, gocBanDau - tienGoc)
  const pctDaTra = gocBanDau > 0 ? (daTra / gocBanDau) * 100 : 0
  const tyLeLai = tienGoc > 0 ? (tienLai / tienGoc) * 100 : 0
  const countPay = effectiveHistory.filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'pay').length
  const totalInterestAdded = effectiveHistory
    .filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'auto')
    .reduce((sum, x) => sum + x.so_tien, 0)

  const periodText =
    selectedMonth === 'latest'
      ? formatMonthLabel(data.thang_cap_nhat_cuoi)
      : formatMonthLabel(selectedMonth)

  const circumference = 2 * Math.PI * 46
  const dashOffset = circumference - (pctDaTra / 100) * circumference

  return (
    <div className="view-enter flex flex-col gap-6">
      {/* Header row with minimalist title and GlassDropdownMenu period filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
            Tổng quan khoản nợ
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {selectedMonth === 'latest'
              ? `Số liệu mới nhất tính đến ${periodText}`
              : `Trạng thái sổ nợ tại mốc ${periodText}`}
          </p>
        </div>

        <GlassDropdownMenu>
          <GlassDropdownMenuTrigger className="border-[var(--border-strong)] bg-[var(--bg-surface)]/75 text-[var(--text-primary)]">
            <HugeiconsIcon icon={Calendar03Icon} />
            <span>{selectedMonth === 'latest' ? 'Mốc: Hiện tại' : `Mốc: ${periodText}`}</span>
            <HugeiconsIcon icon={ChevronDownIcon} className="opacity-60" />
          </GlassDropdownMenuTrigger>
          <GlassDropdownMenuContent align="end">
            <GlassDropdownMenuItem onSelect={() => setSelectedMonth('latest')}>
              <HugeiconsIcon
                icon={Tick02Icon}
                className={selectedMonth === 'latest' ? 'opacity-100' : 'opacity-0'}
              />
              <span>Hiện tại ({formatMonthLabel(data.thang_cap_nhat_cuoi)})</span>
            </GlassDropdownMenuItem>
            <GlassDropdownMenuSeparator />
            {months.map((m) => (
              <GlassDropdownMenuItem key={m.key} onSelect={() => setSelectedMonth(m.key)}>
                <HugeiconsIcon
                  icon={Tick02Icon}
                  className={selectedMonth === m.key ? 'opacity-100' : 'opacity-0'}
                />
                <span className="flex-1">{m.label}</span>
                <span className="ml-3 font-mono text-xs opacity-55">{m.count}</span>
              </GlassDropdownMenuItem>
            ))}
          </GlassDropdownMenuContent>
        </GlassDropdownMenu>
      </div>

      {/* Bento Glass Stage */}
      <GlassStage>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Primary Hero Balance & Repayment Ring */}
          <GlassCard
            role="group"
            aria-label="Tổng nợ cần thanh toán"
            blur={4}
            className="flex flex-col justify-between gap-6 rounded-3xl p-6 sm:p-7 lg:col-span-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Tổng nợ cần thanh toán
                </p>
                <div className="mt-2 font-mono text-3xl leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">
                  <GlassCounter value={Math.round(tong)} locales="vi-VN" /> ₫
                </div>
              </div>

              <div className="relative size-[108px] shrink-0">
                <svg className="size-full -rotate-90" viewBox="0 0 108 108">
                  <circle
                    cx="54"
                    cy="54"
                    r="46"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.1"
                    strokeWidth="8"
                  />
                  <circle
                    cx="54"
                    cy="54"
                    r="46"
                    fill="none"
                    stroke="var(--positive)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    className="transition-[stroke-dashoffset] duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-lg font-semibold">
                    <GlassCounter
                      value={Number(pctDaTra.toFixed(1))}
                      locales="en-US"
                      format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                    />
                    %
                  </span>
                  <span className="text-[10px] opacity-60">đã trả</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-current/10">
                <div
                  className="h-full rounded-full bg-[var(--positive)] transition-[width] duration-700 ease-out"
                  style={{ width: `${Math.min(100, Math.max(0, pctDaTra))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-65">Đã giảm gốc: {fmt(daTra)}</span>
                <span className="font-mono opacity-65">Ban đầu: {fmt(gocBanDau)}</span>
              </div>
            </div>
          </GlassCard>

          {/* 4 Minimalist Metric GlassCards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <GlassCard
              role="group"
              aria-label="Tiền gốc còn lại"
              blur={4}
              className="flex flex-col justify-between gap-3 rounded-3xl p-5 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium opacity-70">Tiền gốc còn lại</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  <HugeiconsIcon icon={Wallet01Icon} className="size-4" />
                </span>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tracking-[-0.02em]">
                  <GlassCounter value={Math.round(tienGoc)} locales="vi-VN" /> ₫
                </div>
                <p className="mt-1 text-xs opacity-55">Dư nợ gốc làm cơ sở tính lãi</p>
              </div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Tiền lãi phát sinh"
              blur={4}
              className="flex flex-col justify-between gap-3 rounded-3xl p-5 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium opacity-70">Tiền lãi cộng dồn</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-[var(--warning-soft)] text-[var(--warning)]">
                  <HugeiconsIcon icon={Coins01Icon} className="size-4" />
                </span>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tracking-[-0.02em] text-[var(--warning)]">
                  <GlassCounter value={Math.round(tienLai)} locales="vi-VN" /> ₫
                </div>
                <p className="mt-1 text-xs opacity-55">Lãi phát sinh hiện tại</p>
              </div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Tổng đã trả vào gốc"
              blur={4}
              className="flex flex-col justify-between gap-3 rounded-3xl p-5 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium opacity-70">Đã thanh toán</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-[var(--positive-soft)] text-[var(--positive)]">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" />
                </span>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tracking-[-0.02em] text-[var(--positive)]">
                  <GlassCounter value={Math.round(daTra)} locales="vi-VN" /> ₫
                </div>
                <p className="mt-1 text-xs opacity-55">{countPay} lần thanh toán đã ghi nhận</p>
              </div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Tỷ lệ lãi trên gốc"
              blur={4}
              className="flex flex-col justify-between gap-3 rounded-3xl p-5 sm:p-6"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium opacity-70">Tỷ lệ lãi / gốc</span>
                <span className="flex size-8 items-center justify-center rounded-full bg-current/8 opacity-75">
                  <HugeiconsIcon icon={Analytics01Icon} className="size-4" />
                </span>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold tracking-[-0.02em]">
                  <GlassCounter
                    value={Number(tyLeLai.toFixed(1))}
                    locales="en-US"
                    format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                  />
                  %
                </div>
                <p className="mt-1 text-xs opacity-55">Tỷ trọng lãi trên gốc hiện tại</p>
              </div>
            </GlassCard>
          </div>
        </div>
      </GlassStage>

      {/* Bottom 2-column detail ledger + Liquid Glass Accordion */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Thông số chi tiết</h2>
          <div className="mt-3 divide-y divide-[var(--border-hairline)] text-sm">
            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--text-secondary)]">Kỳ cập nhật</span>
              <span className="font-mono font-medium text-[var(--accent)]">{periodText}</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--text-secondary)]">Số lần biến động</span>
              <span className="font-mono font-medium">{effectiveHistory.length} lần</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--text-secondary)]">Số lần thanh toán</span>
              <span className="font-mono font-medium">{countPay} lần</span>
            </div>
            <div className="flex items-center justify-between py-3">
              <span className="text-[var(--text-secondary)]">Tổng lãi đã cộng trong sổ</span>
              <span className="font-mono font-medium text-[var(--warning)]">
                +{fmt(totalInterestAdded)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3">
              <span className="text-[var(--text-secondary)]">Trạng thái</span>
              {tienGoc === 0 ? (
                <span className="rounded-full bg-[var(--positive-soft)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--positive)]">
                  Đã tất toán
                </span>
              ) : pctDaTra >= 50 ? (
                <span className="rounded-full bg-[var(--warning-soft)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--warning)]">
                  Đang trả (&gt;50%)
                </span>
              ) : (
                <span className="rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--danger)]">
                  Đang theo dõi
                </span>
              )}
            </div>
          </div>
        </section>

        <div className="relative isolate flex flex-col justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-stage)] p-5 lg:col-span-5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 -z-10 rounded-2xl opacity-75"
            style={{
              backgroundImage:
                'linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <GlassAccordion variant="tiles" collapsible defaultValue={['structure']}>
            <GlassAccordionItem value="structure">
              <GlassAccordionTrigger>Cơ cấu khoản nợ</GlassAccordionTrigger>
              <GlassAccordionContent>
                <p className="text-sm leading-relaxed">
                  Gốc khởi điểm <span className="font-mono font-medium">{fmt(gocBanDau)}</span>, tỷ
                  lệ lãi phát sinh <span className="font-mono font-medium">0.5%/tháng</span> trên
                  dư nợ gốc còn lại ({fmtPct(tyLeLai)} tổng lãi trên gốc hiện tại).
                </p>
              </GlassAccordionContent>
            </GlassAccordionItem>
            <GlassAccordionItem value="source">
              <GlassAccordionTrigger>Chế độ chỉ đọc (Read-Only)</GlassAccordionTrigger>
              <GlassAccordionContent>
                <p className="text-sm leading-relaxed">
                  Giao diện chỉ đọc trực tiếp từ <code className="font-mono">data_no.json</code> và
                  không tự động thay đổi cấu hình hay dữ liệu gốc.
                </p>
              </GlassAccordionContent>
            </GlassAccordionItem>
          </GlassAccordion>
        </div>
      </div>
    </div>
  )
}
