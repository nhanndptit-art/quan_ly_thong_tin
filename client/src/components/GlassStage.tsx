import type { ReactNode } from 'react'

interface GlassStageProps {
  children: ReactNode
  className?: string
}

/**
 * Minimalist architectural stage for clear liquid glass elements.
 * Provides crisp hairline grid lines and subtle tonal depth in the DOM
 * so WebGL2 glass rims bend real geometry without noisy rainbow gradients.
 */
export function GlassStage({ children, className = '' }: GlassStageProps) {
  return (
    <div
      className={`relative isolate overflow-hidden rounded-[28px] border border-[var(--border-hairline)] bg-[var(--bg-stage)] p-5 sm:p-6 ${className}`}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {/* Subtle fine architectural grid */}
        <div
          className="absolute inset-0 opacity-90"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-line) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 85% 80% at 50% 45%, #000 35%, transparent 100%)',
          }}
        />
        {/* Restrained dual-tone refraction wash */}
        <div
          className="absolute -top-24 -left-20 size-96 rounded-full opacity-30 dark:opacity-25"
          style={{
            background: 'radial-gradient(circle, rgba(0, 113, 227, 0.35) 0%, transparent 68%)',
          }}
        />
        <div
          className="absolute -right-20 -bottom-24 size-96 rounded-full opacity-30 dark:opacity-25"
          style={{
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.32) 0%, transparent 68%)',
          }}
        />
      </div>
      {children}
    </div>
  )
}
