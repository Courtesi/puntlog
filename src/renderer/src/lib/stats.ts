import type { Session } from '@shared/types'
import { parseIso } from './utils'

export interface SessionStat {
  session: Session
  start: Date
  end: Date
  // Recorded duration, or estimated from the hand count when the session wasn't timed.
  minutes: number
  estimated: boolean
  // Change since the previous session that recorded a value; null when unknown or a transfer.
  profit: number | null
  hands: number | null
  // Deposit (+) or withdrawal (-) amount for transfer rows.
  transferAmount: number | null
}

export interface Totals {
  count: number
  hours: number
  hands: number
  profit: number | null
  bankroll: number | null
  perHour: number | null
  per100: number | null
  winningSessions: number
  trackedSessions: number
}

// Sessions shorter than this are bankroll snapshots (catch-up entries, imports), not timed play.
const UNTIMED_MINUTES = 1

/**
 * bankroll and hands_played are stored as running snapshots (account balance and the client's
 * lifetime hand counter), so per-session values are deltas between consecutive tracked sessions.
 * Rows flagged as transfers (deposits/withdrawals) move the baseline without producing a result.
 * Untimed sessions get a duration estimated from the average hands/hour of the timed ones.
 */
export function computeSessionStats(ascending: Session[]): SessionStat[] {
  let prevBankroll: number | null = null
  let prevHands: number | null = null
  const stats = ascending.map((session) => {
    const start = parseIso(session.startTime)
    const end = parseIso(session.endTime ?? session.startTime)
    const delta = session.bankroll !== null && prevBankroll !== null ? session.bankroll - prevBankroll : null
    const hands = session.handsPlayed !== null && prevHands !== null ? session.handsPlayed - prevHands : null
    if (session.bankroll !== null) prevBankroll = session.bankroll
    if (session.handsPlayed !== null) prevHands = session.handsPlayed
    return {
      session,
      start,
      end,
      minutes: session.transfer ? 0 : (end.getTime() - start.getTime()) / 60000,
      estimated: false,
      profit: session.transfer ? null : delta,
      hands,
      transferAmount: session.transfer ? delta : null
    }
  })

  const handsPerMinute = averageHandsPerMinute(stats)
  if (handsPerMinute === null) return stats
  return stats.map((s) =>
    !s.session.transfer && s.minutes < UNTIMED_MINUTES && s.hands !== null && s.hands > 0
      ? { ...s, minutes: s.hands / handsPerMinute, estimated: true }
      : s
  )
}

function averageHandsPerMinute(stats: SessionStat[]): number | null {
  let hands = 0
  let minutes = 0
  for (const s of stats) {
    if (s.session.transfer || s.minutes < UNTIMED_MINUTES || s.hands === null || s.hands <= 0) continue
    hands += s.hands
    minutes += s.minutes
  }
  return minutes > 0 ? hands / minutes : null
}

export function computeTotals(stats: SessionStat[]): Totals {
  let profitForRate = 0
  let handsForRate = 0
  let profitForHourly = 0
  let hoursForHourly = 0
  let hands = 0
  let minutes = 0
  let winning = 0
  let tracked = 0
  let profit: number | null = null

  const played = stats.filter((s) => !s.session.transfer)
  for (const s of played) {
    minutes += s.minutes
    if (s.hands !== null && s.hands > 0) hands += s.hands
    if (s.profit === null) continue
    tracked++
    if (s.profit > 0) winning++
    profit = (profit ?? 0) + s.profit
    if (s.hands !== null && s.hands > 0) {
      profitForRate += s.profit
      handsForRate += s.hands
    }
    if (s.minutes > 0) {
      profitForHourly += s.profit
      hoursForHourly += s.minutes / 60
    }
  }

  const withBankroll = stats.filter((s) => s.session.bankroll !== null)
  return {
    count: played.length,
    hours: minutes / 60,
    hands,
    profit,
    bankroll: withBankroll.length ? withBankroll[withBankroll.length - 1].session.bankroll : null,
    perHour: hoursForHourly > 0 ? profitForHourly / hoursForHourly : null,
    per100: handsForRate > 0 ? (profitForRate / handsForRate) * 100 : null,
    winningSessions: winning,
    trackedSessions: tracked
  }
}
