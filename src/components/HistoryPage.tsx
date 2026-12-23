import { useState } from 'react'

import { GlassTabs } from '@/components/liquid-glass'
import type { DebtData } from '@/types'
import { classifyAction, fmt, formatTime } from '@/utils'

interface HistoryPageProps {
  data: DebtData | null
  error: string | null
}

type HistoryFilter = 'all' | 'auto' | 'pay'

const dotStyles = {
  init: {
    cls: 'bg-[#7c5cfc]/15 border-[#7c5cfc] text-[#7c5cfc]',
    icon: '🔰',
  },
  auto: {
    cls: 'bg-[#fbbf24]/15 border-[#fbbf24] text-[#fbbf24]',
    icon: '⚡',
  },
  pay: {
    cls: 'bg-[#22d3a4]/15 border-[#22d3a4] text-[#22d3a4]',
    icon: '💸',
  },
  other: {
    cls: 'bg-[#1a1e35] border-white/20 text-[#8892b0]',
    icon: '●',
  },
} as const

export function HistoryPage({ data, error }: HistoryPageProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all')

  if (error) {
    return (
      <div className="rounded-2xl border border-[#f87171]/60 bg-[#f87171]/12 px-6 py-5 font-mono text-sm leading-relaxed text-[#f87171]">
        ⚠️ Không thể tải <code>data_no.json</code>.<br />
        File <code>data_no.json</code> phải nằm cùng thư mục với <code>index.html</code>.<br />
        Hãy mở trang qua một web server (ví dụ: <code>npm run dev</code> hoặc <code>npx serve .</code>).<br />
        <br />
        Chi tiết: {error}
      </div>
    )
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#131629]/80 px-6 py-10 text-center font-mono text-sm text-[#8892b0]">
        Đang tải dữ liệu từ <code>data_no.json</code>...
      </div>
    )
  }

  const totalLai = data.lich_su
    .filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'auto')
    .reduce((s, x) => s + x.so_tien, 0)
  const totalPay = data.lich_su
    .filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'pay')
    .reduce((s, x) => s + x.so_tien, 0)

  const sorted = [...data.lich_su].reverse()
  const filtered =
    filter === 'all'
      ? sorted
      : sorted.filter((item) => classifyAction(item.hanh_dong, item.so_tien) === filter)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center rounded-full bg-[#7c5cfc]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#7c5cfc]">
            {data.lich_su.length} bản ghi
          </span>
          {totalLai > 0 && (
            <span className="inline-flex items-center rounded-full bg-[#fbbf24]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#fbbf24]">
              +{fmt(totalLai)} lãi cộng
            </span>
          )}
          {totalPay > 0 && (
            <span className="inline-flex items-center rounded-full bg-[#22d3a4]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#22d3a4]">
              −{fmt(totalPay)} đã trả
            </span>
          )}
        </div>

        <GlassTabs
          aria-label="Lọc lịch sử biến động"
          size="sm"
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: 'all', label: 'Tất cả' },
            { value: 'auto', label: 'Cộng lãi' },
            { value: 'pay', label: 'Thanh toán' },
          ]}
        />
      </div>

      <div className="flex flex-col">
        {filtered.map((item, idx) => {
          const type = classifyAction(item.hanh_dong, item.so_tien)
          const { date, time } = formatTime(item.thoi_gian)
          const dot = dotStyles[type]
          const isLast = idx === filtered.length - 1

          return (
            <div
              key={`${item.thoi_gian}-${idx}`}
              className="grid grid-cols-[52px_24px_1fr] gap-x-3.5 sm:grid-cols-[72px_28px_1fr] sm:gap-x-4"
            >
              <div className="pt-5 text-right font-mono text-[11px] leading-[1.4] text-[#5b678d]">
                {date}
                <br />
                {time}
              </div>

              <div className="flex flex-col items-center">
                <div
                  className={`relative z-10 mt-4 flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[13px] ${dot.cls}`}
                >
                  {dot.icon}
                </div>
                {!isLast && (
                  <div className="mt-1 min-h-5 w-0.5 flex-1 bg-gradient-to-b from-white/15 to-transparent" />
                )}
              </div>

              <div>
                <div className="my-2.5 rounded-2xl border border-white/10 bg-[#131629]/85 px-5 py-4 transition-colors duration-150 hover:border-white/20 hover:bg-[#1a1e35]/90">
                  <div className="mb-3.5 flex items-start justify-between gap-3">
                    <div className="text-sm leading-snug font-semibold text-[#e8eaf6]">
                      {item.hanh_dong}
                    </div>
                    <div className="shrink-0 text-right">
                      {item.so_tien === 0 ? (
                        <>
                          <div className="font-mono text-[15px] leading-none font-bold text-[#5b678d]">
                            —
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-[#5b678d]">
                            không biến động
                          </div>
                        </>
                      ) : type === 'auto' ? (
                        <>
                          <div className="font-mono text-[15px] leading-none font-bold text-[#fbbf24]">
                            +{fmt(item.so_tien)}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-[#5b678d]">
                            lãi cộng thêm
                          </div>
                        </>
                      ) : type === 'pay' ? (
                        <>
                          <div className="font-mono text-[15px] leading-none font-bold text-[#f87171]">
                            −{fmt(item.so_tien)}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-[#5b678d]">
                            đã thanh toán
                          </div>
                        </>
                      ) : (
                        <div className="font-mono text-[15px] leading-none font-bold text-[#e8eaf6]">
                          {fmt(item.so_tien)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 border-t border-white/[0.08] pt-3">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] tracking-[0.05em] text-[#5b678d] uppercase">
                        Gốc sau
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[#8892b0]">
                        {fmt(item.goc_hien_tai)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] tracking-[0.05em] text-[#5b678d] uppercase">
                        Lãi sau
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[#8892b0]">
                        {fmt(item.lai_hien_tai)}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-mono text-[10px] tracking-[0.05em] text-[#5b678d] uppercase">
                        Tổng sau
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[#8892b0]">
                        {fmt(item.goc_hien_tai + item.lai_hien_tai)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
