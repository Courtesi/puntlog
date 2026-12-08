import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from './ui/button'
import { useStore } from '@/lib/store'
import { cn, formatDate, formatMoney, formatSigned } from '@/lib/utils'

export interface ChartPoint {
  date: Date
  bankroll: number
  profit: number | null
  transferAmount: number | null
}

const PAD = { top: 14, right: 16, bottom: 26, left: 58 }

function niceTicks(min: number, max: number, count: number): number[] {
  const span = max - min || 1
  const raw = span / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const start = Math.floor(min / step) * step
  const ticks: number[] = []
  for (let v = start; v <= max + step * 0.5; v += step) ticks.push(v)
  return ticks
}

/**
 * Bankroll over sessions: a 2px line with one marker per session. Winning sessions are filled
 * green dots, losing sessions hollow red rings, so the result reads without relying on hue alone.
 */
export function BankrollChart({ points, height = 260 }: { points: ChartPoint[]; height?: number }): React.JSX.Element {
  const { statsVisible, setStatsVisible } = useStore()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<number | null>(null)

  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const geom = useMemo(() => {
    if (points.length < 2 || width < 50) return null
    const values = points.map((p) => p.bankroll)
    let min = Math.min(...values)
    let max = Math.max(...values)
    const pad = (max - min) * 0.08 || 1
    min -= pad
    max += pad
    const ticks = niceTicks(min, max, 4).filter((t) => t >= min && t <= max)
    const plotW = width - PAD.left - PAD.right
    const plotH = height - PAD.top - PAD.bottom
    const x = (i: number): number => PAD.left + (plotW * i) / (points.length - 1)
    const y = (v: number): number => PAD.top + plotH - (plotH * (v - min)) / (max - min)
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.bankroll).toFixed(1)}`).join('')
    const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotW / 90))))
    const xLabels = points.map((_, i) => i).filter((i) => i % labelEvery === 0)
    return { ticks, x, y, path, plotW, plotH, xLabels }
  }, [points, width, height])

  const onMove = (e: React.MouseEvent<SVGSVGElement>): void => {
    if (!geom) return
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - rect.left - PAD.left) / geom.plotW
    setHover(Math.max(0, Math.min(points.length - 1, Math.round(rel * (points.length - 1)))))
  }

  const hp = hover !== null && geom ? points[hover] : null
  const markerR = points.length > 60 ? 3 : 4

  return (
    <div ref={wrapRef} className="relative w-full" style={{ height }}>
      {!geom ? (
        <div className="flex h-full items-center justify-center text-[12.5px] text-muted">
          {statsVisible && points.length < 2 ? 'Track your bankroll in 2+ sessions to see a trend.' : null}
        </div>
      ) : (
        <svg
          width={width}
          height={height}
          // Heavily blurred while hidden, with every marker neutral, so results stay unreadable.
          className={cn('block', !statsVisible && 'pointer-events-none select-none blur-[10px]')}
          aria-hidden={!statsVisible}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          role="img"
          aria-label="Bankroll by session"
        >
          {geom.ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={PAD.left + geom.plotW} y1={geom.y(t)} y2={geom.y(t)} stroke="var(--color-line)" strokeWidth={1} />
              <text
                x={PAD.left - 10}
                y={geom.y(t)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-subtle font-mono text-[10.5px]"
              >
                {formatMoney(t)}
              </text>
            </g>
          ))}
          {geom.xLabels.map((i) => (
            <text key={i} x={geom.x(i)} y={height - 8} textAnchor="middle" className="fill-subtle text-[10.5px]">
              {formatDate(points[i].date)}
            </text>
          ))}

          {hp && hover !== null && (
            <line
              x1={geom.x(hover)}
              x2={geom.x(hover)}
              y1={PAD.top}
              y2={PAD.top + geom.plotH}
              stroke="var(--color-line-strong)"
              strokeWidth={1}
            />
          )}

          <path d={geom.path} fill="none" stroke="var(--color-accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {points.map((p, i) => {
            const isHover = i === hover
            const r = isHover ? markerR + 1.5 : markerR
            const cx = geom.x(i)
            const cy = geom.y(p.bankroll)
            if (!statsVisible || p.profit === null || p.profit === 0) {
              return <circle key={i} cx={cx} cy={cy} r={r} fill="var(--color-muted)" stroke="var(--color-surface)" strokeWidth={2} />
            }
            return p.profit > 0 ? (
              <circle key={i} cx={cx} cy={cy} r={r} fill="var(--color-win)" stroke="var(--color-surface)" strokeWidth={2} />
            ) : (
              <g key={i}>
                <circle cx={cx} cy={cy} r={r + 1} fill="var(--color-surface)" />
                <circle cx={cx} cy={cy} r={r - 0.75} fill="var(--color-surface)" stroke="var(--color-loss)" strokeWidth={1.75} />
              </g>
            )
          })}
        </svg>
      )}

      {!statsVisible && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          <EyeOff className="size-5 text-subtle" />
          <p className="text-[12.5px] text-muted">Stats are hidden</p>
          <Button variant="secondary" size="sm" onClick={() => setStatsVisible(true)}>
            <Eye /> Show stats
          </Button>
        </div>
      )}

      {statsVisible && hp && geom && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 min-w-36 rounded-lg border border-line-strong bg-surface-3/95 px-3 py-2 shadow-xl shadow-black/50"
          style={{
            left: Math.min(Math.max(geom.x(hover) - 72, 4), width - 152),
            top: Math.max(geom.y(hp.bankroll) - 78, 0)
          }}
        >
          <div className="text-[11px] text-muted">{formatDate(hp.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</div>
          <div className="mt-0.5 font-mono text-[14px] font-medium text-fg">{formatMoney(hp.bankroll)}</div>
          {hp.transferAmount !== null && (
            <div className="mt-0.5 text-[12px] text-muted">
              <span className="font-mono">{formatSigned(hp.transferAmount)}</span> {hp.transferAmount < 0 ? 'withdrawal' : 'deposit'}
            </div>
          )}
          {hp.profit !== null && (
            <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
              <span
                className={cn('size-2 rounded-full', hp.profit > 0 ? 'bg-win' : hp.profit < 0 ? 'border-[1.5px] border-loss' : 'bg-muted')}
              />
              <span className="font-mono">{formatSigned(hp.profit)}</span>
              <span>session</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function ChartLegend(): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 text-[11.5px] text-muted">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-win" /> Up
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full border-[1.5px] border-loss" /> Down
      </span>
    </div>
  )
}
