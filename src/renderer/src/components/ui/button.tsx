import type { ComponentProps } from 'react'
import { Slot } from 'radix-ui'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-fg hover:bg-accent-hover shadow-[0_1px_0_0_rgb(255_255_255/0.12)_inset]',
        secondary: 'bg-surface-3 text-fg border border-line-strong hover:bg-line-strong/70',
        outline: 'border border-line-strong bg-transparent text-fg hover:bg-surface-3',
        ghost: 'text-muted hover:bg-surface-3 hover:text-fg',
        destructive: 'text-loss hover:bg-loss/10',
        danger: 'bg-loss/90 text-white hover:bg-loss'
      },
      size: {
        sm: 'h-7 px-2.5 text-[12.5px] [&_svg]:size-3.5',
        md: 'h-8.5 px-3.5 text-[13px] [&_svg]:size-4',
        lg: 'h-10 px-5 text-sm [&_svg]:size-4',
        icon: 'size-8 [&_svg]:size-4',
        'icon-sm': 'size-7 [&_svg]:size-3.5'
      }
    },
    defaultVariants: { variant: 'default', size: 'md' }
  }
)

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }): React.JSX.Element {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export function Kbd({ className, ...props }: ComponentProps<'kbd'>): React.JSX.Element {
  return (
    <kbd
      className={cn('rounded border border-white/15 bg-white/5 px-1 font-mono text-[10.5px] leading-4 opacity-80', className)}
      {...props}
    />
  )
}
