import type { ComponentProps, ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { Tag } from '@shared/types'
import { Button } from './ui/button'
import { Tip } from './ui/overlays'
import { useStore } from '@/lib/store'
import { avatarStyle, cn, formatMoney, formatSigned, initials, tagStyle } from '@/lib/utils'

export function Card({ className, ...props }: ComponentProps<'div'>): React.JSX.Element {
  return <div className={cn('rounded-xl border border-line bg-surface', className)} {...props} />
}

export function CardHeader({
  title,
  subtitle,
  action,
  className
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-5 pt-4 pb-3', className)}>
      <div className="min-w-0">
        <h3 className="text-[13px] font-medium text-fg">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[12px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  actions
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}): React.JSX.Element {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

/** A hidden figure, blurred past reading; the blur is sized in em so it scales with the text. */
export function Blurred({ children, className }: { children: ReactNode; className?: string }): React.JSX.Element {
  return (
    <span aria-label="Hidden" className={cn('inline-block select-none text-muted blur-[0.28em]', className)}>
      <span aria-hidden>{children}</span>
    </span>
  )
}

/** Wraps any figure that should stay hidden until stats are revealed. */
export function HiddenStat({ children }: { children: ReactNode }): React.JSX.Element {
  const { statsVisible } = useStore()
  return statsVisible ? <>{children}</> : <Blurred>{children}</Blurred>
}

/** Eye button that reveals or hides results on the Dashboard and Sessions pages. */
export function StatsToggle(): React.JSX.Element {
  const { statsVisible, setStatsVisible } = useStore()
  const label = statsVisible ? 'Hide stats' : 'Show stats'
  return (
    <Tip content={label} side="bottom">
      <Button
        variant="secondary"
        size="icon"
        className="size-8.5"
        aria-label={label}
        aria-pressed={statsVisible}
        onClick={() => setStatsVisible(!statsVisible)}
      >
        {statsVisible ? <Eye /> : <EyeOff />}
      </Button>
    </Tip>
  )
}

/** A money figure; blurred and uncolored while stats are hidden. */
export function Money({
  value,
  signed,
  decimals = 0,
  colored,
  className,
  suffix
}: {
  value: number | null
  signed?: boolean
  decimals?: 0 | 2
  colored?: boolean
  className?: string
  suffix?: string
}): React.JSX.Element {
  const { statsVisible } = useStore()
  if (value === null) return <span className={cn('text-subtle', className)}>—</span>
  const text = (signed ? formatSigned(value, decimals) : formatMoney(value, decimals)) + (suffix ?? '')
  if (!statsVisible) return <Blurred className={cn('tabular', className)}>{text}</Blurred>
  return (
    <span
      className={cn(
        'tabular',
        colored && (value > 0 ? 'text-win' : value < 0 ? 'text-loss' : 'text-muted'),
        className
      )}
    >
      {text}
    </span>
  )
}

export function Avatar({ name, size = 32, className }: { name: string; size?: number; className?: string }): React.JSX.Element {
  return (
    <div
      className={cn('flex shrink-0 items-center justify-center rounded-full font-semibold', className)}
      style={{ ...avatarStyle(name || '?'), width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {initials(name || '?')}
    </div>
  )
}

export function TagChip({
  tag,
  className,
  children,
  ...props
}: ComponentProps<'span'> & { tag: Tag }): React.JSX.Element {
  return (
    <span
      className={cn('inline-flex h-6 items-center gap-1 rounded-md border px-2 text-[12px] font-medium', className)}
      style={tagStyle(tag.color)}
      {...props}
    >
      {tag.name}
      {children}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  children,
  className
}: {
  icon: ReactNode
  title: string
  children?: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-10 text-center', className)}>
      <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-line-strong bg-surface-2 text-muted [&_svg]:size-5">
        {icon}
      </div>
      <p className="text-[13.5px] font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-[12.5px] text-muted">{children}</div>}
    </div>
  )
}
