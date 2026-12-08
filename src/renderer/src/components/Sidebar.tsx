import { useState } from 'react'
import { Dices, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Settings, Timer, Users, type LucideIcon } from 'lucide-react'
import { Tip } from './ui/overlays'
import { useStore, type Page } from '@/lib/store'
import { cn, readLocal, writeLocal } from '@/lib/utils'

const NAV: { page: Page; label: string; icon: LucideIcon }[] = [
  { page: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { page: 'players', label: 'Players', icon: Users },
  { page: 'session', label: 'Session', icon: Timer },
  { page: 'rng', label: 'RNG', icon: Dices }
]

function NavButton({
  label,
  icon: Icon,
  active,
  collapsed,
  onClick,
  badge
}: {
  label: string
  icon: LucideIcon
  active?: boolean
  collapsed: boolean
  onClick: () => void
  badge?: boolean
}): React.JSX.Element {
  return (
    <Tip content={label} side="right" disabled={!collapsed}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={cn(
          'relative flex h-8.5 w-full items-center gap-3 rounded-md px-2.5 text-[13px] transition-colors',
          active ? 'bg-surface-3 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
          collapsed && 'justify-center px-0'
        )}
      >
        {active && <span className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-accent" />}
        <Icon className={cn('size-4 shrink-0', active && 'text-accent')} />
        {!collapsed && <span className="truncate">{label}</span>}
        {badge && (
          <span
            className={cn('size-1.5 rounded-full bg-win', collapsed ? 'absolute top-1.5 right-2.5' : 'ml-auto')}
            aria-label="Session in progress"
          />
        )}
      </button>
    </Tip>
  )
}

export function Sidebar(): React.JSX.Element {
  const { page, setPage, active } = useStore()
  const [collapsed, setCollapsed] = useState(() => readLocal('sidebarCollapsed', false))

  const toggle = (): void => {
    setCollapsed(!collapsed)
    writeLocal('sidebarCollapsed', !collapsed)
  }

  return (
    <nav
      className={cn(
        'flex shrink-0 flex-col border-r border-line bg-surface px-2.5 py-3 transition-[width] duration-150',
        collapsed ? 'w-[60px]' : 'w-[212px]'
      )}
    >
      <div className="flex flex-col gap-0.5">
        {NAV.map((item) => (
          <NavButton
            key={item.page}
            label={item.label}
            icon={item.icon}
            active={page === item.page}
            collapsed={collapsed}
            onClick={() => setPage(item.page)}
            badge={item.page === 'session' && active !== null}
          />
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3">
        <NavButton label="Settings" icon={Settings} active={page === 'settings'} collapsed={collapsed} onClick={() => setPage('settings')} />
        <NavButton
          label={collapsed ? 'Expand sidebar' : 'Collapse'}
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          collapsed={collapsed}
          onClick={toggle}
        />
      </div>
    </nav>
  )
}
