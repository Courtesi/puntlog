import { useEffect, useState } from 'react'
import { Dices } from 'lucide-react'
import { Button, Kbd } from '@/components/ui/button'
import { Card, PageHeader } from '@/components/common'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

// Low rolls lean violet, high rolls lean red, as the old app shaded info → danger.
function rollColor(roll: number): string {
  const t = (roll - 1) / 99
  return `color-mix(in oklab, var(--color-loss) ${Math.round(t * 100)}%, var(--color-accent))`
}

export function Rng(): React.JSX.Element {
  const { page, compact } = useStore()
  const [roll, setRoll] = useState<number | null>(null)
  const [history, setHistory] = useState<number[]>([])

  const doRoll = (): void => {
    const r = Math.floor(Math.random() * 100) + 1
    setRoll(r)
    setHistory((h) => [r, ...h].slice(0, 12))
  }

  useEffect(() => {
    if (page !== 'rng') return
    const onKey = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement).tagName
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        // also stops Space from re-clicking whichever button still has focus
        e.preventDefault()
        if (!e.repeat) doRoll()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [page])

  return (
    <div className="flex h-full flex-col">
      {!compact && <PageHeader title="RNG" subtitle="Roll 1–100 for mixed strategies." />}
      <Card className={cn('flex flex-1 flex-col items-center justify-center', compact ? 'gap-6 p-4' : 'gap-8 p-10')}>
        <div
          className={cn('font-mono leading-none font-semibold tracking-tighter tabular', compact ? 'text-[104px]' : 'text-[132px]')}
          style={{ color: roll === null ? 'var(--color-line-strong)' : rollColor(roll) }}
        >
          {roll ?? '00'}
        </div>
        <Button size="lg" onClick={doRoll} className="min-w-40">
          <Dices /> Roll <Kbd className="ml-1">Space</Kbd>
        </Button>
        <div className="flex h-7 max-w-full items-center gap-1.5 overflow-hidden">
          {history.slice(1, compact ? 7 : undefined).map((r, i) => (
            <span
              key={i}
              className="rounded-md border border-line px-2 py-0.5 font-mono text-[12px] text-muted"
              style={{ opacity: 1 - i * 0.07 }}
            >
              {r}
            </span>
          ))}
        </div>
      </Card>
    </div>
  )
}
