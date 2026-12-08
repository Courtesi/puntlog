import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const fieldBase =
  'w-full rounded-md border border-line-strong bg-surface-2 text-fg placeholder:text-subtle transition-colors hover:border-subtle/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-50'

export function Input({ className, ...props }: ComponentProps<'input'>): React.JSX.Element {
  return <input className={cn(fieldBase, 'h-8.5 px-3 text-[13px]', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>): React.JSX.Element {
  return <textarea className={cn(fieldBase, 'resize-none px-3 py-2.5 text-[13.5px] leading-relaxed', className)} {...props} />
}

export function Label({ className, ...props }: ComponentProps<'label'>): React.JSX.Element {
  return <label className={cn('mb-1.5 block text-[11.5px] font-medium uppercase tracking-wider text-muted', className)} {...props} />
}
