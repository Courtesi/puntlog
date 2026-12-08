import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Plus, Search, Tag as TagIcon, Trash2, UserPlus, Users, X } from 'lucide-react'
import type { Tag } from '@shared/types'
import { Button, Kbd } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/overlays'
import { useFeedback } from '@/components/ui/feedback'
import { Avatar, EmptyState, TagChip } from '@/components/common'
import { useStore } from '@/lib/store'
import { cn, formatDate, parseIso, relativeTime, tagStyle } from '@/lib/utils'

interface Form {
  name: string
  tagIds: number[]
  notes: string
}

const EMPTY_FORM: Form = { name: '', tagIds: [], notes: '' }

// Every editable field must be part of this snapshot, or the unsaved-changes guard misses it.
function snapshot(f: Form): string {
  return JSON.stringify({ name: f.name.trim(), tagIds: [...f.tagIds].sort((a, b) => a - b), notes: f.notes.replace(/\n+$/, '') })
}

function TagPicker({
  selected,
  onToggle,
  onCreate,
  onDelete
}: {
  selected: number[]
  onToggle(id: number): void
  onCreate(name: string): void
  onDelete(tag: Tag): void
}): React.JSX.Element {
  const { tags } = useStore()
  const [draft, setDraft] = useState('')

  const create = (): void => {
    if (!draft.trim()) return
    onCreate(draft.trim())
    setDraft('')
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed border-line-strong px-2 text-[12px] text-muted transition-colors hover:border-subtle hover:text-fg"
        >
          <Plus className="size-3" /> Add tag
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72">
        <div className="mb-2 text-[11.5px] text-muted">Click to toggle · right-click to delete</div>
        {tags.length === 0 ? (
          <p className="py-2 text-[12.5px] text-subtle">No tags yet. Create one below.</p>
        ) : (
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {tags.map((tag) => {
              const on = selected.includes(tag.id)
              return (
                <ContextMenu key={tag.id}>
                  <ContextMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onToggle(tag.id)}
                      className={cn(
                        'inline-flex h-6.5 items-center gap-1.5 rounded-md border px-2 text-[12px] font-medium transition-colors',
                        !on && 'border-line-strong text-muted hover:text-fg'
                      )}
                      style={on ? tagStyle(tag.color) : undefined}
                    >
                      {on ? <Check className="size-3" /> : <span className="size-2 rounded-full" style={{ background: tag.color }} />}
                      {tag.name}
                    </button>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem destructive onSelect={() => onDelete(tag)}>
                      <Trash2 /> Delete “{tag.name}”
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              )
            })}
          </div>
        )}
        <div className="mt-3 flex gap-1.5 border-t border-line pt-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && create()}
            placeholder="New tag name"
            className="h-7.5"
            autoFocus
          />
          <Button size="sm" variant="secondary" onClick={create} disabled={!draft.trim()}>
            Create
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function Players(): React.JSX.Element {
  const { players, tags, page, compact, reloadPlayers, reloadTags, bridges } = useStore()
  const { confirm, toast } = useFeedback()

  const [search, setSearch] = useState('')
  const [currentId, setCurrentId] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<Form>(EMPTY_FORM)
  const [baseline, setBaseline] = useState(snapshot(EMPTY_FORM))
  const [meta, setMeta] = useState<{ createdAt: string | null; updatedAt: string | null }>({ createdAt: null, updatedAt: null })
  const nameRef = useRef<HTMLInputElement>(null)

  const dirty = editing && snapshot(form) !== baseline
  const tagById = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags])

  const confirmDiscard = useCallback(async () => {
    if (!dirty) return true
    return confirm({
      title: 'Discard changes?',
      description: `You have unsaved changes for ${form.name.trim() || 'this player'}. Discard them without saving?`,
      confirmLabel: 'Discard',
      destructive: true
    })
  }, [dirty, form.name, confirm])

  const loadPlayer = useCallback(
    async (id: number) => {
      if (id === currentId && editing) return
      if (!(await confirmDiscard())) return
      const p = await window.api.players.get(id)
      if (!p) return
      const f = { name: p.name, tagIds: p.tagIds, notes: p.notes }
      setCurrentId(p.id)
      setEditing(true)
      setForm(f)
      setBaseline(snapshot(f))
      setMeta({ createdAt: p.createdAt, updatedAt: p.updatedAt })
    },
    [currentId, editing, confirmDiscard]
  )

  const newPlayer = useCallback(async () => {
    if (!(await confirmDiscard())) return
    setCurrentId(null)
    setEditing(true)
    setForm(EMPTY_FORM)
    setBaseline(snapshot(EMPTY_FORM))
    setMeta({ createdAt: null, updatedAt: null })
    requestAnimationFrame(() => nameRef.current?.focus())
  }, [confirmDiscard])

  // Compact window shows one panel at a time; this returns from the player to the list.
  const backToList = async (): Promise<void> => {
    if (!(await confirmDiscard())) return
    setCurrentId(null)
    setEditing(false)
    setForm(EMPTY_FORM)
    setBaseline(snapshot(EMPTY_FORM))
  }

  const save = useCallback(async () => {
    if (!editing) return
    if (!form.name.trim()) {
      toast('Please enter a player name.', 'error')
      nameRef.current?.focus()
      return
    }
    const res = await window.api.players.save({ id: currentId, ...form })
    if (!res.ok) {
      toast(res.error, 'error')
      return
    }
    const f = { name: res.value.name, tagIds: res.value.tagIds, notes: res.value.notes }
    setCurrentId(res.value.id)
    setForm(f)
    setBaseline(snapshot(f))
    setMeta({ createdAt: res.value.createdAt, updatedAt: res.value.updatedAt })
    await reloadPlayers()
    toast('Player saved')
  }, [editing, form, currentId, reloadPlayers, toast])

  const remove = async (): Promise<void> => {
    if (currentId === null) return
    const ok = await confirm({
      title: 'Delete player?',
      description: `Delete '${form.name}'? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true
    })
    if (!ok) return
    await window.api.players.remove(currentId)
    setCurrentId(null)
    setEditing(false)
    setForm(EMPTY_FORM)
    setBaseline(snapshot(EMPTY_FORM))
    await reloadPlayers()
  }

  const toggleTag = (id: number): void =>
    setForm((f) => ({ ...f, tagIds: f.tagIds.includes(id) ? f.tagIds.filter((t) => t !== id) : [...f.tagIds, id] }))

  const createTag = async (name: string): Promise<void> => {
    const tag = await window.api.tags.create(name)
    await reloadTags()
    setForm((f) => (f.tagIds.includes(tag.id) ? f : { ...f, tagIds: [...f.tagIds, tag.id] }))
  }

  const deleteTag = async (tag: Tag): Promise<void> => {
    const ok = await confirm({
      title: 'Delete tag?',
      description: `Delete tag '${tag.name}'? It will be removed from every player who has it. This cannot be undone.`,
      confirmLabel: 'Delete tag',
      destructive: true
    })
    if (!ok) return
    await window.api.tags.remove(tag.id)
    // The tag is gone from the DB already, so drop it from both the form and the saved baseline.
    setForm((f) => ({ ...f, tagIds: f.tagIds.filter((t) => t !== tag.id) }))
    setBaseline((b) => {
      const parsed = JSON.parse(b) as Form
      return snapshot({ ...parsed, tagIds: parsed.tagIds.filter((t) => t !== tag.id) })
    })
    await Promise.all([reloadTags(), reloadPlayers()])
  }

  // Expose the guard and a way to open a player to the rest of the app.
  useEffect(() => {
    bridges.current.confirmDiscardPlayer = confirmDiscard
    bridges.current.openPlayer = (id) => void loadPlayer(id)
  }, [bridges, confirmDiscard, loadPlayer])

  useEffect(() => {
    if (page !== 'players') return
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void save()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [page, save])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return players
    return players.filter(
      (p) => p.name.toLowerCase().includes(q) || p.tagIds.some((id) => tagById.get(id)?.name.toLowerCase().includes(q))
    )
  }, [players, search, tagById])

  const selectedTags = form.tagIds.map((id) => tagById.get(id)).filter((t): t is Tag => t !== undefined)

  return (
    <div className={cn('flex h-full', compact ? 'gap-0' : 'gap-4')}>
      {/* List */}
      <div
        className={cn(
          'flex flex-col overflow-hidden rounded-xl border border-line bg-surface',
          compact ? 'min-w-0 flex-1' : 'w-[300px] shrink-0',
          compact && editing && 'hidden'
        )}
      >
        <div className="border-b border-line p-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h1 className="text-[15px] font-semibold">Players</h1>
              <p className="text-[12px] text-muted">
                {filtered.length === players.length ? `${players.length} total` : `${filtered.length} of ${players.length}`}
              </p>
            </div>
            <Button size="sm" onClick={() => void newPlayer()}>
              <UserPlus /> New
            </Button>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-subtle" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search names or tags" className="pl-8" />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-subtle hover:text-fg"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
        <div
          className="flex-1 overflow-y-auto p-1.5"
          onClick={(e) => {
            // Clicking empty space below the list starts a new player, as in the original app.
            if (e.target === e.currentTarget) void newPlayer()
          }}
        >
          {filtered.length === 0 && (
            <p className="px-3 py-6 text-center text-[12.5px] text-subtle">{players.length ? 'No matches.' : 'No players yet.'}</p>
          )}
          {filtered.map((p) => {
            const selected = editing && p.id === currentId
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void loadPlayer(p.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors',
                  selected ? 'bg-accent-soft' : 'hover:bg-surface-2'
                )}
              >
                <Avatar name={p.name} size={26} />
                <span className={cn('flex-1 truncate text-[13px]', selected && 'text-fg font-medium')}>{p.name}</span>
                <span className="flex gap-1">
                  {p.tagIds.slice(0, 4).map((id) => {
                    const t = tagById.get(id)
                    return t ? <span key={id} className="size-1.5 rounded-full" style={{ background: t.color }} title={t.name} /> : null
                  })}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Detail */}
      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface',
          compact && !editing && 'hidden'
        )}
      >
        {!editing ? (
          <EmptyState icon={<Users />} title="Select a player" className="h-full">
            Pick someone from the list, or create a new player to start taking notes.
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={() => void newPlayer()}>
                <UserPlus /> New player
              </Button>
            </div>
          </EmptyState>
        ) : (
          <>
            <div className={cn('flex border-b border-line', compact ? 'items-center gap-2 px-2 py-2' : 'items-start gap-4 px-6 py-5')}>
              {compact && (
                <Button variant="ghost" size="icon-sm" onClick={() => void backToList()} aria-label="Back to players">
                  <ArrowLeft />
                </Button>
              )}
              <Avatar name={form.name} size={compact ? 28 : 48} />
              <div className="min-w-0 flex-1">
                <input
                  ref={nameRef}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Player name"
                  className={cn(
                    '-ml-2 w-full rounded-md border border-transparent bg-transparent px-2 py-0.5 font-semibold tracking-tight placeholder:text-subtle hover:border-line-strong focus:border-accent focus:outline-none',
                    compact ? 'text-[15px]' : 'text-[20px]'
                  )}
                />
                <p className={cn('mt-0.5 text-[12px] text-muted', compact && 'hidden')}>
                  {currentId === null
                    ? 'New player · fill in a name and save'
                    : [
                        meta.createdAt && `Added ${formatDate(parseIso(meta.createdAt), { month: 'short', day: 'numeric', year: 'numeric' })}`,
                        meta.updatedAt && `updated ${relativeTime(parseIso(meta.updatedAt))}`
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
              </div>
              <div className={cn('flex items-center', compact ? 'gap-1' : 'gap-2')}>
                {dirty && (
                  <span className="mr-1 flex items-center gap-1.5 text-[12px] text-warn" title="Unsaved changes">
                    <span className="size-1.5 rounded-full bg-warn" />
                    {!compact && 'Unsaved'}
                  </span>
                )}
                {currentId !== null && (
                  <Button
                    variant="destructive"
                    size={compact ? 'icon-sm' : 'icon'}
                    onClick={() => void remove()}
                    aria-label="Delete player"
                    title="Delete player"
                  >
                    <Trash2 />
                  </Button>
                )}
                <Button size={compact ? 'sm' : 'md'} onClick={() => void save()} disabled={!dirty}>
                  Save {!compact && <Kbd>Ctrl S</Kbd>}
                </Button>
              </div>
            </div>

            <div className={cn('flex min-h-0 flex-1 flex-col', compact ? 'gap-3 p-3' : 'gap-5 px-6 py-5')}>
              <div>
                <Label>
                  <span className="inline-flex items-center gap-1.5">
                    <TagIcon className="size-3" /> Tags
                  </span>
                </Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedTags.map((t) => (
                    <TagChip key={t.id} tag={t} className="pr-1">
                      <button
                        type="button"
                        onClick={() => toggleTag(t.id)}
                        className="rounded p-0.5 opacity-60 hover:bg-white/10 hover:opacity-100"
                        aria-label={`Remove ${t.name}`}
                      >
                        <X className="size-3" />
                      </button>
                    </TagChip>
                  ))}
                  <TagPicker
                    selected={form.tagIds}
                    onToggle={toggleTag}
                    onCreate={(n) => void createTag(n)}
                    onDelete={(t) => void deleteTag(t)}
                  />
                </div>
              </div>

              <div className="flex min-h-0 flex-1 flex-col">
                <Label htmlFor="player-notes">Notes</Label>
                <Textarea
                  id="player-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Tendencies, reads, hands to remember…"
                  className="min-h-0 flex-1"
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
