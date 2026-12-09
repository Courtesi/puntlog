import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, CircleStop, Loader2, Play, Timer, Trash2 } from 'lucide-react'
import type { Session as SessionT } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Dialog, DialogContent } from '@/components/ui/overlays'
import { useFeedback } from '@/components/ui/feedback'
import { BankrollChart, ChartLegend, type ChartPoint } from '@/components/BankrollChart'
import { Card, CardHeader, EmptyState, Money, PageHeader, StatsToggle } from '@/components/common'
import { useElapsed } from '@/lib/hooks'
import { useStore } from '@/lib/store'
import type { SessionStat } from '@/lib/stats'
import { cn, formatCompact, formatDate, formatDuration, formatSigned, formatTime, parseIso } from '@/lib/utils'

function parseOptionalNumber(text: string, integer: boolean): number | null | 'invalid' {
  const t = text.trim().replace(/[$,]/g, '')
  if (!t) return null
  const n = Number(t)
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) return 'invalid'
  return n
}

// ---------- Active session ----------

function ActiveSession({ session }: { session: SessionT }): React.JSX.Element {
  const { sessions, totals, reloadSessions, bridges, statsVisible, compact } = useStore()
  const { confirm, toast } = useFeedback()
  const elapsed = useElapsed(session.startTime)
  const [notes, setNotes] = useState(session.notes)
  const [saveState, setSaveState] = useState<'idle' | 'pending' | 'saved'>('idle')
  const [bankroll, setBankroll] = useState('')
  const [hands, setHands] = useState('')
  const notesRef = useRef(notes)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const lastHands = useMemo(() => [...sessions].reverse().find((s) => s.handsPlayed !== null)?.handsPlayed ?? null, [sessions])

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
      await window.api.sessions.saveNotes(session.id, notesRef.current)
      setSaveState('saved')
    }
  }, [session.id])

  const scheduleSave = useCallback(() => {
    setSaveState('pending')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      void window.api.sessions.saveNotes(session.id, notesRef.current).then(() => setSaveState('saved'))
    }, 600)
  }, [session.id])

  const updateNotes = useCallback(
    (next: string) => {
      notesRef.current = next
      setNotes(next)
      scheduleSave()
    },
    [scheduleSave]
  )

  useEffect(() => {
    bridges.current.flushSessionNotes = flush
    return () => {
      bridges.current.flushSessionNotes = undefined
    }
  }, [bridges, flush])

  const end = async (): Promise<void> => {
    const b = parseOptionalNumber(bankroll, false)
    const h = parseOptionalNumber(hands, true)
    if (b === 'invalid') return toast('Enter a numeric bankroll amount, e.g. 245.50', 'error')
    if (h === 'invalid') return toast('Enter a whole number for the hand counter.', 'error')
    await flush()
    await window.api.sessions.end(session.id, b, h)
    await reloadSessions()
    if (b !== null && totals.bankroll !== null) {
      toast(`Session ended · ${statsVisible ? formatSigned(b - totals.bankroll, 2) : 'result hidden'}`)
    } else {
      toast('Session ended')
    }
  }

  const cancel = async (): Promise<void> => {
    const ok = await confirm({
      title: 'Cancel session?',
      description: "This discards the session and its notes entirely. It won't appear in your history.",
      confirmLabel: 'Discard session',
      cancelLabel: 'Keep playing',
      destructive: true
    })
    if (!ok) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    await window.api.sessions.cancel(session.id)
    await reloadSessions()
  }

  const start = parseIso(session.startTime)

  const saveIndicator = (
    <span className="flex items-center gap-1.5 text-[11.5px] text-subtle">
      {saveState === 'pending' && (
        <>
          <Loader2 className="size-3 animate-spin" /> Saving
        </>
      )}
      {saveState === 'saved' && (
        <>
          <Check className="size-3" /> Saved
        </>
      )}
    </span>
  )
  const notesCard = (
    <Card className={cn('flex min-h-0 flex-col', compact ? 'flex-1 p-3' : 'p-5')}>
      <div className="mb-2 flex items-center justify-between">
        <Label className="mb-0" htmlFor="session-notes">
          Session notes
        </Label>
        {saveIndicator}
      </div>
      <Textarea
        id="session-notes"
        value={notes}
        onChange={(e) => updateNotes(e.target.value)}
        placeholder="Table dynamics, hands to review, tilt check…"
        className="min-h-0 flex-1"
      />
    </Card>
  )
  const bankrollField = (
    <div className="min-w-0">
      <Label htmlFor="end-bankroll">Bankroll ($)</Label>
      <Input
        id="end-bankroll"
        inputMode="decimal"
        value={bankroll}
        onChange={(e) => setBankroll(e.target.value)}
        placeholder={totals.bankroll !== null && statsVisible ? `Last: ${totals.bankroll}` : 'e.g. 2450'}
        className="font-mono"
      />
    </div>
  )
  const handsField = (
    <div className="min-w-0">
      <Label htmlFor="end-hands">Hand counter</Label>
      <Input
        id="end-hands"
        inputMode="numeric"
        value={hands}
        onChange={(e) => setHands(e.target.value)}
        placeholder={lastHands !== null ? `Last: ${lastHands}` : compact ? 'Lifetime hands' : 'Lifetime hands shown in client'}
        className="font-mono"
      />
    </div>
  )

  // Compact window: notes fill the space with the end-of-session fields below; the timer is in the tab strip.
  if (compact) {
    return (
      <div className="flex h-full flex-col gap-2.5">
        {notesCard}
        <Card className="p-3">
          <div className="grid grid-cols-2 gap-2">
            {bankrollField}
            {handsField}
          </div>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="px-2.5" onClick={() => void cancel()}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={() => void end()}>
              <CircleStop /> End session
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Session"
        subtitle="Notes save automatically as you type."
        actions={
          <Button variant="ghost" onClick={() => void cancel()}>
            Cancel session
          </Button>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-[1fr_300px] gap-4">
        {notesCard}

        <div className="flex flex-col gap-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-[12px] font-medium text-win">
              <span className="size-2 rounded-full bg-win" /> Live
            </div>
            <div className="mt-3 font-mono text-[34px] font-medium leading-none tracking-tight tabular">{formatDuration(elapsed)}</div>
            <div className="mt-2 text-[12.5px] text-muted">
              Started {formatDate(start, { weekday: 'short', month: 'short', day: 'numeric' })} at {formatTime(start)}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-4 text-[13px] font-medium">End session</h3>
            <div className="space-y-3.5">
              {bankrollField}
              {handsField}
            </div>
            <p className="mt-3 text-[11.5px] leading-relaxed text-subtle">Both optional. The end time is recorded automatically.</p>
            <Button className="mt-4 w-full" onClick={() => void end()}>
              <CircleStop /> End session
            </Button>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ---------- Edit dialog ----------

function EditSessionDialog({ stat, onClose }: { stat: SessionStat | null; onClose(): void }): React.JSX.Element {
  const { reloadSessions } = useStore()
  const { confirm, toast } = useFeedback()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [bankroll, setBankroll] = useState('')
  const [hands, setHands] = useState('')
  const [notes, setNotes] = useState('')
  const [transfer, setTransfer] = useState(false)

  useEffect(() => {
    if (!stat) return
    const s = stat.session
    setStart(s.startTime.slice(0, 16))
    setEnd((s.endTime ?? s.startTime).slice(0, 16))
    setBankroll(s.bankroll === null ? '' : String(s.bankroll))
    setHands(s.handsPlayed === null ? '' : String(s.handsPlayed))
    setNotes(s.notes)
    setTransfer(s.transfer)
  }, [stat])

  const save = async (): Promise<void> => {
    if (!stat) return
    if (!start || !end) return toast('Enter both a start and an end time.', 'error')
    if (end < start) return toast("End time can't be before start time.", 'error')
    const b = parseOptionalNumber(bankroll, false)
    const h = parseOptionalNumber(hands, true)
    if (b === 'invalid') return toast('Enter a numeric bankroll amount, e.g. 245.50', 'error')
    if (h === 'invalid') return toast('Enter a whole number for the hand counter.', 'error')
    await window.api.sessions.update({
      id: stat.session.id,
      startTime: `${start}:00`,
      endTime: `${end}:00`,
      notes: notes.replace(/\n+$/, ''),
      bankroll: b,
      handsPlayed: h,
      transfer
    })
    await reloadSessions()
    onClose()
    toast('Session updated')
  }

  const remove = async (): Promise<void> => {
    if (!stat) return
    const ok = await confirm({
      title: 'Delete session?',
      description: 'Delete this session permanently? This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true
    })
    if (!ok) return
    await window.api.sessions.remove(stat.session.id)
    await reloadSessions()
    onClose()
  }

  return (
    <Dialog open={stat !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent title="Edit session" description={stat ? formatDate(stat.start, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : ''} className="w-[480px]">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="edit-start">Start</Label>
            <Input id="edit-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} className="[color-scheme:dark]" />
          </div>
          <div>
            <Label htmlFor="edit-end">End</Label>
            <Input id="edit-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} className="[color-scheme:dark]" />
          </div>
          <div>
            <Label htmlFor="edit-hands">Hand counter</Label>
            <Input id="edit-hands" inputMode="numeric" value={hands} onChange={(e) => setHands(e.target.value)} className="font-mono" />
          </div>
          <div>
            <Label htmlFor="edit-bankroll">Bankroll ($)</Label>
            <Input id="edit-bankroll" inputMode="decimal" value={bankroll} onChange={(e) => setBankroll(e.target.value)} className="font-mono" />
          </div>
        </div>
        <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-[13px]">
          <input
            type="checkbox"
            checked={transfer}
            onChange={(e) => setTransfer(e.target.checked)}
            className="mt-0.5 size-3.5 accent-accent"
          />
          <span>
            Deposit or withdrawal
            <span className="block text-[11.5px] text-subtle">The bankroll change isn't counted as a result.</span>
          </span>
        </label>
        <div className="mt-3">
          <Label htmlFor="edit-notes">Notes</Label>
          <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="h-36" />
        </div>
        <div className="mt-5 flex items-center gap-2">
          <Button variant="destructive" onClick={() => void remove()}>
            <Trash2 /> Delete
          </Button>
          <Button variant="ghost" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()}>Save changes</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Idle: history ----------

export function SessionDuration({ stat }: { stat: SessionStat }): React.JSX.Element {
  if (!stat.estimated) return <>{formatDuration(stat.minutes)}</>
  return <span title="Estimated from hands played at your average hands/hour">~{formatDuration(stat.minutes)}</span>
}

function SessionHistory(): React.JSX.Element {
  const { stats, totals, reloadSessions } = useStore()
  const [editing, setEditing] = useState<SessionStat | null>(null)

  const start = async (): Promise<void> => {
    await window.api.sessions.start()
    await reloadSessions()
  }

  const chartPoints = useMemo<ChartPoint[]>(
    () =>
      stats
        .filter((s) => s.session.bankroll !== null)
        .map((s) => ({ date: s.start, bankroll: s.session.bankroll!, profit: s.profit, transferAmount: s.transferAmount })),
    [stats]
  )
  const rows = useMemo(() => [...stats].reverse(), [stats])

  return (
    <div>
      <PageHeader
        title="Sessions"
        subtitle={
          totals.count
            ? `${totals.count} session${totals.count === 1 ? '' : 's'} · ${totals.hours.toFixed(1)}h played · ${formatCompact(totals.hands)} hands`
            : 'No completed sessions yet.'
        }
        actions={
          <>
            <StatsToggle />
            <Button size="lg" onClick={() => void start()}>
              <Play className="fill-current" /> Start session
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-4">
        {[
          { label: 'Total result', value: <Money value={totals.profit} signed colored /> },
          { label: 'Hourly', value: <Money value={totals.perHour} signed decimals={2} colored suffix="/hr" /> },
          { label: 'Per 100 hands', value: <Money value={totals.per100} signed decimals={2} colored suffix="/100" /> }
        ].map((s) => (
          <Card key={s.label} className="px-5 py-3.5">
            <div className="text-[12px] text-muted">{s.label}</div>
            <div className="mt-1 font-mono text-[18px] font-medium">{s.value}</div>
          </Card>
        ))}
      </div>

      <Card className="mb-4">
        <CardHeader title="Bankroll" subtitle="Every tracked session" action={<ChartLegend />} />
        <div className="px-3 pb-3">
          <BankrollChart points={chartPoints} height={220} />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="History" subtitle="Click a session to edit or delete it." />
        {rows.length === 0 ? (
          <EmptyState icon={<Timer />} title="No sessions yet">
            Start your first session to see it here.
          </EmptyState>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-y border-line text-left text-[11.5px] uppercase tracking-wider text-subtle">
                <th className="py-2 pl-5 font-medium">Date</th>
                <th className="py-2 font-medium">Time</th>
                <th className="py-2 font-medium">Duration</th>
                <th className="py-2 text-right font-medium">Hands</th>
                <th className="py-2 text-right font-medium">Result</th>
                <th className="py-2 pr-5 text-right font-medium">Bankroll</th>
                <th className="w-[30%] py-2 pr-5 pl-6 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr
                  key={s.session.id}
                  onClick={() => setEditing(s)}
                  className="cursor-pointer border-b border-line/60 last:border-0 hover:bg-surface-2"
                >
                  <td className="py-2.5 pl-5">{formatDate(s.start, { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                  <td className="py-2.5 text-muted">{formatTime(s.start)}</td>
                  <td className="py-2.5 text-muted tabular">{s.session.transfer ? '—' : <SessionDuration stat={s} />}</td>
                  <td className="py-2.5 text-right font-mono text-muted">{s.session.transfer ? '—' : (s.hands ?? '—')}</td>
                  <td className="py-2.5 text-right font-mono">
                    {s.session.transfer ? (
                      <span className="text-muted">
                        <span className="mr-2 font-sans text-[12px] text-subtle">
                          {s.transferAmount !== null && s.transferAmount < 0 ? 'Withdrawal' : 'Deposit'}
                        </span>
                        <Money value={s.transferAmount} signed />
                      </span>
                    ) : (
                      <Money value={s.profit} signed colored />
                    )}
                  </td>
                  <td className="py-2.5 pr-5 text-right font-mono text-muted">
                    <Money value={s.session.bankroll} />
                  </td>
                  <td className="max-w-0 truncate py-2.5 pr-5 pl-6 text-muted">{s.session.notes.split('\n')[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <EditSessionDialog stat={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

export function Session(): React.JSX.Element {
  const { active } = useStore()
  // key on the id so a new session starts with fresh local state
  return active ? <ActiveSession key={active.id} session={active} /> : <SessionHistory />
}
