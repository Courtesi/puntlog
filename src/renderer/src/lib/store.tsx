import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { PlayerSummary, Session, Tag } from '@shared/types'
import { computeSessionStats, computeTotals, type SessionStat, type Totals } from './stats'
import { readLocal, writeLocal } from './utils'

export type Page = 'dashboard' | 'players' | 'session' | 'rng' | 'settings'
const PAGES: Page[] = ['dashboard', 'players', 'session', 'rng', 'settings']

// The compact window (used while a session runs) only has room for these two.
export type CompactPage = 'session' | 'players' | 'rng'
const isCompactPage = (p: Page): p is CompactPage => p === 'session' || p === 'players' || p === 'rng'

/** Hooks the always-mounted pages register so other parts of the app can reach them. */
export interface Bridges {
  // Players form: whether it has unsaved edits, and how to ask the user about discarding them.
  confirmDiscardPlayer?: () => Promise<boolean>
  openPlayer?: (id: number) => void
  // Session notes: flush the debounced autosave.
  flushSessionNotes?: () => Promise<void>
}

interface Store {
  // The page currently on screen; in compact mode this is always 'session' or 'players'.
  page: Page
  setPage(p: Page): void
  compact: boolean
  setCompact(v: boolean): void
  pinned: boolean
  setPinned(v: boolean): void
  // Results (money, win %, bankroll chart) start hidden on every launch until revealed.
  statsVisible: boolean
  setStatsVisible(v: boolean): void
  tags: Tag[]
  players: PlayerSummary[]
  sessions: Session[]
  stats: SessionStat[]
  totals: Totals
  active: Session | null
  ready: boolean
  reloadTags(): Promise<void>
  reloadPlayers(): Promise<void>
  reloadSessions(): Promise<void>
  bridges: React.MutableRefObject<Bridges>
}

const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export function StoreProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [fullPage, setFullPage] = useState<Page>(() => {
    const saved = readLocal<Page>('page', 'dashboard')
    return PAGES.includes(saved) ? saved : 'dashboard'
  })
  const [compactPage, setCompactPage] = useState<CompactPage>('session')
  const [compact, setCompactState] = useState(false)
  const [pinned, setPinnedState] = useState(false)
  const [statsVisible, setStatsVisible] = useState(false)
  const [tags, setTags] = useState<Tag[]>([])
  const [players, setPlayers] = useState<PlayerSummary[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [active, setActive] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const bridges = useRef<Bridges>({})

  const reloadTags = useCallback(async () => setTags(await window.api.tags.list()), [])
  const reloadPlayers = useCallback(async () => setPlayers(await window.api.players.list()), [])
  const reloadSessions = useCallback(async () => {
    const [list, act] = await Promise.all([window.api.sessions.list(), window.api.sessions.active()])
    setSessions(list)
    setActive(act)
  }, [])

  useEffect(() => {
    void Promise.all([
      reloadTags(),
      reloadPlayers(),
      reloadSessions(),
      window.api.window.getCompact().then(setCompactState),
      window.api.window.getPinned().then(setPinnedState)
    ]).then(() => setReady(true))
    return window.api.window.onCompactChange(setCompactState)
  }, [reloadTags, reloadPlayers, reloadSessions])

  // Starting a session shrinks the window to compact mode; ending or cancelling it expands it again.
  const prevActiveId = useRef<number | null | undefined>(undefined)
  useEffect(() => {
    if (!ready) return
    const id = active?.id ?? null
    if (prevActiveId.current !== undefined && prevActiveId.current !== id) {
      if (id !== null) setCompactPage('session')
      window.api.window.setCompact(id !== null)
    }
    prevActiveId.current = id
  }, [ready, active?.id])

  const setPage = useCallback(
    (p: Page) => {
      if (compact && isCompactPage(p)) {
        setCompactPage(p)
        return
      }
      setFullPage(p)
      writeLocal('page', p)
      // A page the compact window can't show (e.g. Dashboard) expands the window first.
      if (compact) window.api.window.setCompact(false)
    },
    [compact]
  )

  const setCompact = useCallback(
    (v: boolean) => {
      if (v) setCompactPage(isCompactPage(fullPage) ? fullPage : 'session')
      window.api.window.setCompact(v)
    },
    [fullPage]
  )

  const setPinned = useCallback((v: boolean) => {
    setPinnedState(v)
    window.api.window.setPinned(v)
  }, [])

  const stats = useMemo(() => computeSessionStats(sessions), [sessions])
  const totals = useMemo(() => computeTotals(stats), [stats])

  const value: Store = {
    page: compact ? compactPage : fullPage,
    setPage,
    compact,
    setCompact,
    pinned,
    setPinned,
    statsVisible,
    setStatsVisible,
    tags,
    players,
    sessions,
    stats,
    totals,
    active,
    ready,
    reloadTags,
    reloadPlayers,
    reloadSessions,
    bridges
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
