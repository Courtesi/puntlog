import type { ComponentProps, ReactNode } from 'react'
import { ContextMenu as CM, Dialog as D, Popover as P, Tooltip as T } from 'radix-ui'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

const panel = 'rounded-lg border border-line-strong bg-surface-2 text-fg shadow-2xl shadow-black/60'

// ---------- Dialog ----------

export const Dialog = D.Root

export function DialogContent({
  className,
  children,
  title,
  description,
  ...props
}: ComponentProps<typeof D.Content> & { title: string; description?: ReactNode }): React.JSX.Element {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/60" />
      <D.Content
        className={cn(panel, 'fixed left-1/2 top-1/2 z-50 w-[440px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 p-5', className)}
        {...props}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <D.Title className="text-[15px] font-semibold">{title}</D.Title>
            {description ? (
              <D.Description className="mt-1 text-[13px] text-muted">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{title}</D.Description>
            )}
          </div>
          <D.Close className="-mr-1 -mt-1 rounded-md p-1 text-muted hover:bg-surface-3 hover:text-fg">
            <X className="size-4" />
          </D.Close>
        </div>
        {children}
      </D.Content>
    </D.Portal>
  )
}

// ---------- Popover ----------

export const Popover = P.Root
export const PopoverTrigger = P.Trigger

export function PopoverContent({ className, ...props }: ComponentProps<typeof P.Content>): React.JSX.Element {
  return (
    <P.Portal>
      <P.Content sideOffset={6} className={cn(panel, 'z-50 p-3', className)} {...props} />
    </P.Portal>
  )
}

// ---------- Tooltip ----------

export const TooltipProvider = T.Provider

export function Tip({
  content,
  children,
  side = 'top',
  disabled
}: {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  disabled?: boolean
}): React.JSX.Element {
  if (disabled) return <>{children}</>
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="z-50 rounded-md border border-line-strong bg-surface-3 px-2 py-1 text-[12px] text-fg shadow-lg"
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  )
}

// ---------- Context menu ----------

export const ContextMenu = CM.Root
export const ContextMenuTrigger = CM.Trigger

export function ContextMenuContent({ className, ...props }: ComponentProps<typeof CM.Content>): React.JSX.Element {
  return (
    <CM.Portal>
      <CM.Content className={cn(panel, 'z-50 min-w-40 p-1', className)} {...props} />
    </CM.Portal>
  )
}

export function ContextMenuItem({
  className,
  destructive,
  ...props
}: ComponentProps<typeof CM.Item> & { destructive?: boolean }): React.JSX.Element {
  return (
    <CM.Item
      className={cn(
        'flex cursor-default items-center gap-2 rounded px-2 py-1.5 text-[13px] outline-none data-[highlighted]:bg-surface-3 [&_svg]:size-3.5',
        destructive && 'text-loss',
        className
      )}
      {...props}
    />
  )
}
