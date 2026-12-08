import { FolderOpen, Pin } from 'lucide-react'
import { Card, PageHeader } from '@/components/common'
import { useStore } from '@/lib/store'

export function Settings(): React.JSX.Element {
  const { pinned, setPinned } = useStore()

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />

      <Card className="p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
            <Pin className="size-4" />
          </div>
          <div className="flex-1">
            <h3 className="text-[13.5px] font-medium">Keep compact window on top</h3>
            <p className="mt-0.5 text-[12.5px] text-muted">
              While a session is running the app shrinks to a compact window. Pin it above the poker client so it stays visible.
              Also toggled with the pin in the compact window's title bar.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={pinned}
            aria-label="Keep compact window on top"
            onClick={() => setPinned(!pinned)}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${pinned ? 'bg-accent' : 'bg-line-strong'}`}
          >
            <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-[left] ${pinned ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-3 text-muted">
            <FolderOpen className="size-4" />
          </div>
          <div>
            <h3 className="text-[13.5px] font-medium">Data</h3>
            <p className="selectable mt-0.5 text-[12.5px] text-muted">
              Players, tags and sessions live in <span className="font-mono text-fg">%LOCALAPPDATA%\PlayerTracker\players.db</span>.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
