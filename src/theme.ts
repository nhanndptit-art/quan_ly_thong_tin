import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'

const THEME_KEY = 'debttracker-theme'
const listeners = new Set<() => void>()

const readTheme = (): Theme =>
  document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'

export function useTheme(): [Theme, (next: Theme, control?: Element | null) => void] {
  const theme = useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    readTheme,
    () => 'light' as Theme,
  )

  const toggle = (next: Theme, control?: Element | null) => {
    if (control) {
      turnTheme(next, control)
    } else {
      setTheme(next)
    }
  }

  return [theme, toggle]
}

const TURN = {
  look: 'band' as const,
  gather: 620,
  hold: 1,
  strike: 1,
  snap: 440,
  release: 220,
  run: 2700,
  tight: 28,
  curve: 0.12,
  alpha: 1.1,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.15,
  tones: 0,
  soft: 1.2,
  dusk: 0.09,
}

const PALETTE = {
  dark: {
    a: [0.6845, 0.4668, 0.5485],
    b: [0.3523, 0.3275, 0.4449],
    c: [0.5, 0.5, 0.5],
    d: [0.8777, 0.2144, 0.525],
  },
  light: {
    a: [0.2145, 0.5587, 0.8347],
    b: [0.258, 0.2285, 0.173],
    c: [0.5, 0.5, 0.5],
    d: [0.3511, 0.9302, 0.6401],
  },
}

const loadSweep = () => import('@/components/liquid-glass/glass-sweep')
export const warmTheme = () => {
  void loadSweep().catch(() => {})
}

export function turnTheme(next: Theme, control: Element) {
  loadSweep().then(
    ({ sweepFrom, sweepPage }) => {
      const { at, keep, above } = sweepFrom(control, 'center')
      const played = sweepPage({
        at,
        keep,
        above,
        from: 'top',
        colors: null,
        tune: { ...TURN, palette: PALETTE[next] },
        work: Promise.resolve(),
        change: () => {
          flushSync(() => setTheme(next))
        },
      })
      if (!played) setTheme(next)
    },
    () => setTheme(next),
  )
}

export function setTheme(next: Theme) {
  document.documentElement.setAttribute('data-theme', next)
  document.documentElement.style.colorScheme = next
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', next === 'dark' ? '#0b0d12' : '#f5f6f8')
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {}
  listeners.forEach((l) => l())

  const swap = new ResizeObserver(() => {
    swap.disconnect()
    for (const a of document.getAnimations()) {
      if (a instanceof CSSTransition) a.finish()
    }
  })
  swap.observe(document.documentElement)
}
