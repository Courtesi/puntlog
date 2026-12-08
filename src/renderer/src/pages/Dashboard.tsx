import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Play, Timer, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BankrollChart, ChartLegend, type ChartPoint } from '@/components/BankrollChart'
import { Avatar, Card, CardHeader, EmptyState, HiddenStat, Money, PageHeader, StatsToggle, TagChip } from '@/components/common'
import { useElapsed } from '@/lib/hooks'
import { useStore } from '@/lib/store'
import { cn, formatCompact, formatDate, formatDuration, formatTime, parseIso, relativeTime } from '@/lib/utils'
import { SessionDuration } from './Session'

type Range = '30' | '90' | 'all'

function StatTile({
  label,
  children,
  sub
}: {
  label: string
  children: React.ReactNode
  sub?: React.ReactNode
}): React.JSX.Element {
  return (
    <Card className="px-5 py-4">
      <div className="text-[12px] font-medium text-muted">{label}</div>
      <div className="mt-2 font-mono text-[26px] font-medium leading-none tracking-tight">{children}</div>
      {sub && <div className="mt-2.5 text-[12px] text-muted">{sub}</div>}
    </Card>
  )
}

function ActiveSessionBanner(): React.JSX.Element | null {
  const { active, setPage } = useStore()
  const elapsed = useElapsed(active?.startTime ?? null)
  if (!active) return null
  return (
    <Card className="mb-5 flex items-center gap-4 border-win/25 bg-win/[0.04] px-5 py-3.5">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full rounded-full bg-win/40" />
        <span className="relative inline-flex size-2.5 rounded-full bg-win" />
      </span>
      <div className="text-[13px]">
        <span className="font-medium">Session in progress</span>
        <span className="text-muted">
          {' '}· started {formatTime(parseIso(active.startTime))} · {formatDuration(elapsed)} elapsed
        </span>
      </div>
      <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setPage('session')}>
        Open session <ArrowRight />
      </Button>
    </Card>
  )
}

export function Dashboard(): React.JSX.Element {
  const { stats, totals, players, tags, setPage, active, bridges } = useStore()
  const [range, setRange] = useState<Range>('90')

  const chartPoints = useMemo<ChartPoint[]>(() => {
    const cutoff = range === 'all' ? 0 : Date.now() - Number(range) * 86400000
    return stats
      .filter((s) => s.session.bankroll !== null && s.start.getTime() >= cutoff)
      .map((s) => ({ date: s.start, bankroll: s.session.bankroll!, profit: s.profit, transferAmount: s.transferAmount }))
  }, [stats, range])

  const rangeProfit = useMemo(() => {
    if (chartPoints.length < 1) return null
    return chartPoints.reduce((sum, p) => sum + (p.profit ?? 0), 0)
  }, [chartPoints])

  const recentSessions = useMemo(() => stats.filter((s) => !s.session.transfer).reverse().slice(0, 6), [stats])
  const transfers = useMemo(() => {
    const rows = stats.filter((s) => s.session.transfer && s.transferAmount !== null)
    let deposited = 0
    let withdrawn = 0
    for (const s of rows) {
      if (s.transferAmount! >= 0) deposited += s.transferAmount!
      else withdrawn -= s.transferAmount!
    }
    return { deposited, withdrawn, net: deposited - withdrawn, recent: rows.reverse().slice(0, 6) }
  }, [stats])
  const recentPlayers = useMemo(
    () =>
      [...players]
        .filter((p) => p.updatedAt)
        .sort((a, b) => (b.updatedAt! > a.updatedAt! ? 1 : -1))
        .slice(0, 6),
    [players]
  )
  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])

  const today = formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={today}
        actions={
          <>
            <StatsToggle />
            {!active && (
              <Button onClick={() => setPage('session')}>
                <Play /> Start session
              </Button>
            )}
          </>
        }
      />

      <ActiveSessionBanner />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile
          label="Bankroll"
          sub={
            <>
              <Money value={totals.profit} signed colored /> all time
            </>
          }
        >
          <Money value={totals.bankroll} />
        </StatTile>
        <StatTile
          label="Hourly rate"
          sub={`${totals.hours.toFixed(1)}h across ${totals.count} sessions`}
        >
          <Money value={totals.perHour} signed decimals={2} colored suffix="/hr" />
        </StatTile>
        <StatTile label="Win rate" sub={`${formatCompact(totals.hands)} hands tracked`}>
          <Money value={totals.per100} signed decimals={2} colored suffix="/100" />
        </StatTile>
        <StatTile
          label="Winning sessions"
          sub={`${totals.trackedSessions} sessions with a tracked result`}
        >
          <HiddenStat>
            <span className="tabular">
              {totals.trackedSessions ? Math.round((totals.winningSessions / totals.trackedSessions) * 100) : 0}
              <span className="text-[18px] text-muted">%</span>
            </span>
          </HiddenStat>
        </StatTile>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Bankroll"
          subtitle={
            rangeProfit !== null ? (
              <>
                <Money value={rangeProfit} signed colored /> over {chartPoints.filter((p) => p.transferAmount === null).length} sessions
              </>
            ) : (
              'No sessions in this range'
            )
          }
          action={
            <div className="flex items-center gap-4">
              <ChartLegend />
              <div className="flex rounded-md border border-line-strong p-0.5">
                {(['30', '90', 'all'] as Range[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={cn(
                      'h-6 rounded px-2.5 text-[12px] transition-colors',
                      range === r ? 'bg-surface-3 text-fg' : 'text-muted hover:text-fg'
                    )}
                  >
                    {r === 'all' ? 'All' : `${r}d`}
                  </button>
                ))}
              </div>
            </div>
          }
        />
        <div className="px-3 pb-3">
          <BankrollChart points={chartPoints} height={280} />
        </div>
      </Card>

      <Card className="mt-4">
        <CardHeader
          title="Deposits & withdrawals"
          subtitle={
            transfers.recent.length ? (
              <>
                <Money value={transfers.net} signed /> net
              </>
            ) : (
              'No deposits or withdrawals yet'
            )
          }
        />
        <div className="grid grid-cols-1 gap-4 px-5 pb-4 lg:grid-cols-[220px_1fr]">
          <div className="flex flex-col gap-3">
            <div>
              <div className="text-[12px] text-muted">Deposited</div>
              <Money value={transfers.deposited} className="mt-1 block font-mono text-[18px]" />
            </div>
            <div>
              <div className="text-[12px] text-muted">Withdrawn</div>
              <Money value={transfers.withdrawn} className="mt-1 block font-mono text-[18px]" />
            </div>
          </div>
          {transfers.recent.length > 0 && (
            <ul className="-mx-3 -my-1">
              {transfers.recent.map((s) => {
                const out = s.transferAmount! < 0
                return (
                  <li key={s.session.id} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-surface-2">
                    <span className="flex size-6 items-center justify-center rounded-md bg-surface-3 text-muted [&_svg]:size-3.5">
                      {out ? <ArrowUpRight /> : <ArrowDownLeft />}
                    </span>
                    <div className="w-24 text-[13px]">{formatDate(s.start, { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <div className="text-[12.5px] text-muted">{out ? 'Withdrawal' : 'Deposit'}</div>
                    <div className="min-w-0 flex-1 truncate text-[12.5px] text-subtle">{s.session.notes}</div>
                    <Money value={s.transferAmount} signed className="font-mono text-[13px]" />
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Recent sessions"
            action={
              <Button variant="ghost" size="sm" onClick={() => setPage('session')}>
                View all <ArrowRight />
              </Button>
            }
          />
          {recentSessions.length === 0 ? (
            <EmptyState icon={<Timer />} title="No sessions yet">
              Start a session to begin tracking results.
            </EmptyState>
          ) : (
            <ul className="px-2 pb-2">
              {recentSessions.map((s) => (
                <li key={s.session.id} className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-surface-2">
                  <div className="w-24 text-[13px]">{formatDate(s.start, { weekday: 'short', month: 'short', day: 'numeric' })}</div>
                  <div className="text-[12.5px] text-muted">
                    <SessionDuration stat={s} />
                  </div>
                  <div className="text-[12.5px] text-muted">{s.hands !== null ? `${s.hands} hands` : ''}</div>
                  <Money value={s.profit} signed colored className="ml-auto font-mono text-[13px]" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Recently updated players"
            action={
              <Button variant="ghost" size="sm" onClick={() => setPage('players')}>
                All players <ArrowRight />
              </Button>
            }
          />
          {recentPlayers.length === 0 ? (
            <EmptyState icon={<Users />} title="No players yet">
              Add players and notes from the Players page.
            </EmptyState>
          ) : (
            <ul className="px-2 pb-2">
              {recentPlayers.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPage('players')
                      bridges.current.openPlayer?.(p.id)
                    }}
                    className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left hover:bg-surface-2"
                  >
                    <Avatar name={p.name} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px]">{p.name}</div>
                    </div>
                    <div className="hidden gap-1 xl:flex">
                      {p.tagIds
                        .map((id) => tagById.get(id))
                        .filter((t) => t !== undefined)
                        .slice(0, 2)
                        .map((t) => (
                          <TagChip key={t.id} tag={t} className="h-5 px-1.5 text-[11px]" />
                        ))}
                    </div>
                    <span className="w-16 text-right text-[12px] text-subtle">{relativeTime(parseIso(p.updatedAt!))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
