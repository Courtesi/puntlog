import { useEffect, useState } from 'react'
import { Copy, Maximize2, Minimize2, Minus, Pin, PinOff, Square, X } from 'lucide-react'
import { Tip } from './ui/overlays'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

export function ChipLogo({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10" fill="var(--color-accent)" />
      <circle cx="12" cy="12" r="6.2" fill="none" stroke="white" strokeOpacity="0.85" strokeWidth="1.4" strokeDasharray="2.6 2.25" />
      <circle cx="12" cy="12" r="3.4" fill="white" fillOpacity="0.9" />
    </svg>
  )
}

function WindowButton({
  onClick,
  label,
  danger,
  narrow,
  active,
  children
}: {
  onClick: () => void
  label: string
  danger?: boolean
  narrow?: boolean
  active?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Tip content={label} side="bottom">
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          'no-drag flex h-full items-center justify-center transition-colors [&_svg]:size-3.5',
          narrow ? 'w-9' : 'w-[46px]',
          active ? 'text-accent' : 'text-muted',
          danger ? 'hover:bg-[#e81123] hover:text-white' : 'hover:bg-white/8 hover:text-fg'
        )}
      >
        {children}
      </button>
    </Tip>
  )
}

export function TitleBar(): React.JSX.Element {
  const { compact, setCompact, pinned, setPinned, active } = useStore()
  const [maximized, setMaximized] = useState(false)
  useEffect(() => window.api.window.onMaximizedChange(setMaximized), [])

  return (
    <header
      className="drag flex h-9 shrink-0 items-center border-b border-line bg-surface"
      onDoubleClick={() => !compact && window.api.window.toggleMaximize()}
    >
      <div className="flex min-w-0 items-center gap-2 pl-3">
        <ChipLogo className="size-4 shrink-0" />
        {!compact && <span className="text-[12px] font-medium tracking-wide text-muted">Player Tracker</span>}
      </div>
      <div className="ml-auto flex h-full" onDoubleClick={(e) => e.stopPropagation()}>
        {compact ? (
          <>
            <WindowButton narrow label={pinned ? 'Unpin from top' : 'Keep on top'} active={pinned} onClick={() => setPinned(!pinned)}>
              {pinned ? <Pin className="fill-current" /> : <PinOff />}
            </WindowButton>
            <WindowButton narrow label="Expand window" onClick={() => setCompact(false)}>
              <Maximize2 />
            </WindowButton>
            <WindowButton narrow label="Minimize" onClick={() => window.api.window.minimize()}>
              <Minus />
            </WindowButton>
            <WindowButton narrow label="Close" danger onClick={() => window.api.window.close()}>
              <X className="size-4!" />
            </WindowButton>
          </>
        ) : (
          <>
            {active && (
              <WindowButton label="Compact window" onClick={() => setCompact(true)}>
                <Minimize2 />
              </WindowButton>
            )}
            <WindowButton label="Minimize" onClick={() => window.api.window.minimize()}>
              <Minus />
            </WindowButton>
            <WindowButton label={maximized ? 'Restore' : 'Maximize'} onClick={() => window.api.window.toggleMaximize()}>
              {maximized ? <Copy className="-scale-x-100" /> : <Square />}
            </WindowButton>
            <WindowButton label="Close" danger onClick={() => window.api.window.close()}>
              <X className="size-4!" />
            </WindowButton>
          </>
        )}
      </div>
    </header>
  )
}
