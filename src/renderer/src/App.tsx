import { useEffect } from 'react'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/Sidebar'
import { TooltipProvider } from './components/ui/overlays'
import { FeedbackProvider } from './components/ui/feedback'
import { useElapsed } from './lib/hooks'
import { StoreProvider, useStore, type Page } from './lib/store'
import { cn, formatDuration } from './lib/utils'
import { Dashboard } from './pages/Dashboard'
import { Players } from './pages/Players'
import { Session } from './pages/Session'
import { Rng } from './pages/Rng'
import { Settings } from './pages/Settings'

// Pages stay mounted and are only hidden, so unsaved player edits and the session notes
// autosave survive switching pages and switching between the full and compact window.
const PAGES: { page: Page; Component: () => React.JSX.Element; fill?: boolean }[] = [
  { page: 'dashboard', Component: Dashboard },
  { page: 'players', Component: Players, fill: true },
  { page: 'session', Component: Session },
  { page: 'rng', Component: Rng, fill: true },
  { page: 'settings', Component: Settings }
]

/** Tab strip that replaces the sidebar in the compact window. */
function CompactTabs(): React.JSX.Element {
  const { page, setPage, active } = useStore()
  const elapsed = useElapsed(active?.startTime ?? null)
  const tabs: { page: Page; label: React.ReactNode }[] = [
    {
      page: 'session',
      label: (
        <>
          Session
          {active && (
            <span className="flex items-center gap-1 font-mono text-[11.5px] text-muted">
              <span className="size-1.5 rounded-full bg-win" />
              {formatDuration(elapsed)}
            </span>
          )}
        </>
      )
    },
    { page: 'players', label: 'Players' },
    { page: 'rng', label: 'RNG' }
  ]
  return (
    <div className="flex shrink-0 gap-1 border-b border-line bg-surface px-2 py-1.5">
      {tabs.map((t) => (
        <button
          key={t.page}
          type="button"
          onClick={() => setPage(t.page)}
          className={cn(
            'flex h-7 flex-1 items-center justify-center gap-2 rounded-md text-[12.5px] transition-colors',
            page === t.page ? 'bg-surface-3 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg'
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

function Shell(): React.JSX.Element {
  const { page, ready, active, bridges, compact } = useStore()

  useEffect(
    () =>
      window.api.window.onCloseRequested(async () => {
        const ok = (await bridges.current.confirmDiscardPlayer?.()) ?? true
        if (!ok) return
        await bridges.current.flushSessionNotes?.()
        window.api.window.confirmClose()
      }),
    [bridges]
  )

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      {compact && <CompactTabs />}
      <div className="flex min-h-0 flex-1">
        {!compact && <Sidebar />}
        <main className="min-w-0 flex-1">
          {ready &&
            PAGES.map(({ page: p, Component, fill }) => {
              // The active session view fills the window; the history view scrolls.
              const fills = fill || (p === 'session' && active !== null)
              return (
                <section
                  key={p}
                  hidden={page !== p}
                  className={cn('h-full', compact ? 'p-2.5' : 'px-8 py-7', fills ? 'overflow-hidden' : 'overflow-y-auto')}
                >
                  <div className={cn('mx-auto max-w-[1280px]', fills && 'h-full')}>
                    <Component />
                  </div>
                </section>
              )
            })}
        </main>
      </div>
    </div>
  )
}

export default function App(): React.JSX.Element {
  return (
    <StoreProvider>
      <FeedbackProvider>
        <TooltipProvider delayDuration={300}>
          <Shell />
        </TooltipProvider>
      </FeedbackProvider>
    </StoreProvider>
  )
}
