import { GlassCard, GlassCounter } from '@/components/liquid-glass'
import type { DebtData } from '@/types'
import { classifyAction, fmt, fmtPct } from '@/utils'

interface OverviewPageProps {
  data: DebtData | null
  error: string | null
}

export function OverviewPage({ data, error }: OverviewPageProps) {
  if (error) {
    return (
      <div className="flex flex-col gap-7">
        <div className="rounded-2xl border border-[#f87171]/60 bg-[#f87171]/12 px-6 py-5 font-mono text-sm leading-relaxed text-[#f87171]">
          ⚠️ Không thể tải <code>data_no.json</code>.<br />
          File <code>data_no.json</code> phải nằm cùng thư mục với <code>index.html</code>.<br />
          Hãy mở trang qua một web server (ví dụ: <code>npm run dev</code> hoặc <code>npx serve .</code>).<br />
          <br />
          Chi tiết: {error}
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-7">
        <div className="rounded-2xl border border-white/10 bg-[#131629]/80 px-6 py-10 text-center font-mono text-sm text-[#8892b0]">
          Đang tải dữ liệu từ <code>data_no.json</code>...
        </div>
      </div>
    )
  }

  const gocBanDau = data.lich_su[0]?.goc_hien_tai ?? data.tien_goc
  const tong = data.tien_goc + data.tien_lai
  const daTra = gocBanDau - data.tien_goc
  const pctDaTra = gocBanDau > 0 ? (daTra / gocBanDau) * 100 : 0
  const countPay = data.lich_su.filter((x) => classifyAction(x.hanh_dong, x.so_tien) === 'pay').length
  const tyLe = data.tien_goc > 0 ? (data.tien_lai / data.tien_goc) * 100 : 0
  const [y, m] = data.thang_cap_nhat_cuoi.split('-')

  const circumference = 2 * Math.PI * 55
  const offset = circumference - (pctDaTra / 100) * circumference

  return (
    <div className="flex flex-col gap-7">
      {/* Ambient backdrop stage so clear GlassCard widgets refract real DOM colour */}
      <div className="relative isolate overflow-hidden rounded-[30px] border border-white/10 bg-[#101324] p-5 sm:p-6">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div
            className="absolute -top-20 -left-16 size-80 rounded-full opacity-55 blur-2xl"
            style={{ background: 'radial-gradient(circle, #7c5cfc 0%, transparent 70%)' }}
          />
          <div
            className="absolute top-1/3 left-1/2 size-72 -translate-x-1/2 rounded-full opacity-40 blur-2xl"
            style={{ background: 'radial-gradient(circle, #22d3a4 0%, transparent 70%)' }}
          />
          <div
            className="absolute -right-14 -bottom-20 size-80 rounded-full opacity-45 blur-2xl"
            style={{ background: 'radial-gradient(circle, #fbbf24 0%, transparent 70%)' }}
          />
          <div
            className="absolute top-6 right-12 size-44 rounded-full opacity-35 blur-xl"
            style={{ background: 'radial-gradient(circle, #f87171 0%, transparent 70%)' }}
          />
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          {/* Progress Ring GlassCard */}
          <GlassCard
            role="group"
            aria-label="Tiến độ thanh toán"
            tint={0.56}
            blur={6}
            className="flex flex-row items-center justify-between gap-5 rounded-3xl p-6 sm:p-7 lg:flex-col lg:justify-center"
          >
            <div className="flex flex-col items-center gap-4">
              <div className="font-mono text-[11px] tracking-[0.08em] text-[#9aa5c4] uppercase">
                ĐÃ THANH TOÁN
              </div>
              <div className="relative size-[140px]">
                <svg className="size-full -rotate-90" width="140" height="140" viewBox="0 0 140 140">
                  <defs>
                    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#7c5cfc" />
                      <stop offset="100%" stopColor="#22d3a4" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="70"
                    cy="70"
                    r="55"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r="55"
                    fill="none"
                    stroke="url(#ringGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    className="transition-[stroke-dashoffset] duration-1000 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="font-mono text-[26px] leading-none font-semibold text-white">
                    <GlassCounter
                      value={Number(pctDaTra.toFixed(1))}
                      locales="en-US"
                      format={{ minimumFractionDigits: 1, maximumFractionDigits: 1 }}
                    />
                    %
                  </div>
                  <div className="mt-1 text-[10px] tracking-[0.04em] text-[#9aa5c4]">đã trả</div>
                </div>
              </div>
            </div>

            <div className="text-left lg:text-center">
              <div className="font-mono text-[13px] font-semibold text-[#22d3a4]">
                {daTra > 0 ? fmt(daTra) : '0 ₫'}
              </div>
              <div className="mt-0.5 text-[11px] text-[#9aa5c4]">/ tổng nợ ban đầu</div>
            </div>
          </GlassCard>

          {/* 4 KPI Stat GlassCards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <GlassCard
              role="group"
              aria-label="Tiền gốc"
              tint={0.56}
              blur={6}
              className="relative flex flex-col gap-2.5 overflow-hidden rounded-3xl p-6"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-[#7c5cfc]" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.06em] text-[#9aa5c4] uppercase">
                  TIỀN GỐC
                </span>
                <span className="text-base opacity-85">🏦</span>
              </div>
              <div className="font-mono text-[21px] leading-tight font-semibold tracking-[-0.02em] text-white">
                <GlassCounter value={Math.round(data.tien_goc)} locales="vi-VN" /> ₫
              </div>
              <div className="text-xs text-[#9aa5c4]">Số tiền gốc còn lại</div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Tiền lãi"
              tint={0.56}
              blur={6}
              className="relative flex flex-col gap-2.5 overflow-hidden rounded-3xl p-6"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-[#fbbf24]" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.06em] text-[#9aa5c4] uppercase">
                  TIỀN LÃI
                </span>
                <span className="text-base opacity-85">📈</span>
              </div>
              <div className="font-mono text-[21px] leading-tight font-semibold tracking-[-0.02em] text-[#fbbf24]">
                <GlassCounter value={Math.round(data.tien_lai)} locales="vi-VN" /> ₫
              </div>
              <div className="text-xs text-[#9aa5c4]">Lãi phát sinh hiện tại</div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Tổng nợ"
              tint={0.56}
              blur={6}
              className="relative flex flex-col gap-2.5 overflow-hidden rounded-3xl p-6"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-[#f87171]" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.06em] text-[#9aa5c4] uppercase">
                  TỔNG NỢ
                </span>
                <span className="text-base opacity-85">⚖️</span>
              </div>
              <div className="font-mono text-[21px] leading-tight font-semibold tracking-[-0.02em] text-[#f87171]">
                <GlassCounter value={Math.round(tong)} locales="vi-VN" /> ₫
              </div>
              <div className="text-xs text-[#9aa5c4]">Gốc + lãi cần trả</div>
            </GlassCard>

            <GlassCard
              role="group"
              aria-label="Đã thanh toán"
              tint={0.56}
              blur={6}
              className="relative flex flex-col gap-2.5 overflow-hidden rounded-3xl p-6"
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-[3px] bg-[#22d3a4]" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.06em] text-[#9aa5c4] uppercase">
                  ĐÃ THANH TOÁN
                </span>
                <span className="text-base opacity-85">✅</span>
              </div>
              <div className="font-mono text-[21px] leading-tight font-semibold tracking-[-0.02em] text-[#22d3a4]">
                <GlassCounter value={daTra > 0 ? Math.round(daTra) : 0} locales="vi-VN" /> ₫
              </div>
              <div className="text-xs text-[#9aa5c4]">Tổng đã trả vào gốc</div>
            </GlassCard>
          </div>
        </div>
      </div>

      {/* Plain info detail panel (following layout.md: plain panels for lists/details) */}
      <section className="rounded-2xl border border-white/10 bg-[#131629]/85 px-7 py-6">
        <h2 className="mb-4 font-mono text-[13px] font-semibold tracking-[0.06em] text-[#8892b0] uppercase">
          Thông tin chi tiết
        </h2>
        <div className="flex flex-col divide-y divide-white/[0.08]">
          <div className="flex items-center justify-between py-3.5 first:pt-0">
            <div className="flex items-center gap-2 text-[13px] text-[#8892b0]">
              <span>📅</span>
              <span>Cập nhật lần cuối</span>
            </div>
            <div className="font-mono text-[13px] font-medium text-[#7c5cfc]">
              Tháng {m}/{y}
            </div>
          </div>

          <div className="flex items-center justify-between py-3.5">
            <div className="flex items-center gap-2 text-[13px] text-[#8892b0]">
              <span>🕐</span>
              <span>Số lần biến động</span>
            </div>
            <div className="font-mono text-[13px] font-medium text-[#e8eaf6]">
              {data.lich_su.length} lần
            </div>
          </div>

          <div className="flex items-center justify-between py-3.5">
            <div className="flex items-center gap-2 text-[13px] text-[#8892b0]">
              <span>💸</span>
              <span>Số lần thanh toán</span>
            </div>
            <div className="font-mono text-[13px] font-medium text-[#e8eaf6]">
              {countPay} lần
            </div>
          </div>

          <div className="flex items-center justify-between py-3.5">
            <div className="flex items-center gap-2 text-[13px] text-[#8892b0]">
              <span>📊</span>
              <span>Tỷ lệ lãi / gốc</span>
            </div>
            <div className="font-mono text-[13px] font-medium text-[#e8eaf6]">
              {fmtPct(tyLe)}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3.5">
            <div className="flex items-center gap-2 text-[13px] text-[#8892b0]">
              <span>⚠️</span>
              <span>Trạng thái</span>
            </div>
            <div>
              {data.tien_goc === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22d3a4]/14 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#22d3a4]">
                  ✅ Đã tất toán
                </span>
              ) : pctDaTra >= 50 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fbbf24]/14 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#fbbf24]">
                  🔄 Đang trả (&gt;50%)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f87171]/14 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#f87171]">
                  ⚠️ Đang theo dõi
                </span>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
