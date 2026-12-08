import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { AlertDialog as AD } from 'radix-ui'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { Button } from './button'
import { cn } from '@/lib/utils'

interface ConfirmOptions {
  title: string
  description: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

type Toast = { id: number; kind: 'success' | 'error'; message: string }

interface FeedbackApi {
  confirm(opts: ConfirmOptions): Promise<boolean>
  toast(message: string, kind?: Toast['kind']): void
}

const FeedbackContext = createContext<FeedbackApi | null>(null)

export function useFeedback(): FeedbackApi {
  const ctx = useContext(FeedbackContext)
  if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider')
  return ctx
}

/** App-wide promise-based confirm dialog plus lightweight toasts. */
export function FeedbackProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [pending, setPending] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const confirm = useCallback((opts: ConfirmOptions) => {
    resolver.current?.(false)
    setPending(opts)
    return new Promise<boolean>((resolve) => (resolver.current = resolve))
  }, [])

  const settle = (value: boolean): void => {
    resolver.current?.(value)
    resolver.current = null
    setPending(null)
  }

  const toast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, kind, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 2600)
  }, [])

  return (
    <FeedbackContext.Provider value={{ confirm, toast }}>
      {children}

      <AD.Root open={pending !== null} onOpenChange={(open) => !open && settle(false)}>
        <AD.Portal>
          <AD.Overlay className="fixed inset-0 z-50 bg-black/60" />
          <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[400px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line-strong bg-surface-2 p-5 shadow-2xl shadow-black/60">
            <AD.Title className="text-[15px] font-semibold">{pending?.title}</AD.Title>
            <AD.Description className="mt-2 text-[13px] leading-relaxed text-muted">{pending?.description}</AD.Description>
            <div className="mt-5 flex justify-end gap-2">
              <AD.Cancel asChild>
                <Button variant="ghost">{pending?.cancelLabel ?? 'Cancel'}</Button>
              </AD.Cancel>
              <AD.Action asChild>
                <Button variant={pending?.destructive ? 'danger' : 'default'} onClick={() => settle(true)}>
                  {pending?.confirmLabel ?? 'Confirm'}
                </Button>
              </AD.Action>
            </div>
          </AD.Content>
        </AD.Portal>
      </AD.Root>

      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex max-w-sm items-start gap-2 rounded-lg border bg-surface-2 px-3.5 py-2.5 text-[13px] shadow-xl shadow-black/50',
              t.kind === 'error' ? 'border-loss/40' : 'border-line-strong'
            )}
          >
            {t.kind === 'error' ? (
              <AlertCircle className="mt-px size-4 shrink-0 text-loss" />
            ) : (
              <CheckCircle2 className="mt-px size-4 shrink-0 text-win" />
            )}
            <span className="selectable">{t.message}</span>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  )
}
