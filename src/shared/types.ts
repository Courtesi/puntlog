export interface Tag {
  id: number
  name: string
  color: string
}

export interface PlayerSummary {
  id: number
  name: string
  tagIds: number[]
  updatedAt: string | null
}

export interface Player {
  id: number
  name: string
  notes: string
  tagIds: number[]
  createdAt: string | null
  updatedAt: string | null
}

export interface PlayerInput {
  id: number | null
  name: string
  notes: string
  tagIds: number[]
}

export interface Session {
  id: number
  startTime: string
  endTime: string | null
  notes: string
  // Both are running snapshots (account balance / lifetime hand counter), not per-session values.
  bankroll: number | null
  handsPlayed: number | null
  // A deposit/withdrawal: the bankroll change isn't a poker result.
  transfer: boolean
}

export interface SessionEdit {
  id: number
  startTime: string
  endTime: string
  notes: string
  bankroll: number | null
  handsPlayed: number | null
  transfer: boolean
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

export interface Api {
  window: {
    minimize(): void
    toggleMaximize(): void
    close(): void
    onMaximizedChange(cb: (maximized: boolean) => void): () => void
    // Main asks the renderer before closing so the unsaved-changes guard can run.
    onCloseRequested(cb: () => void): () => void
    confirmClose(): void
    // Compact mode: the small window used while a session is running.
    getCompact(): Promise<boolean>
    setCompact(compact: boolean): void
    onCompactChange(cb: (compact: boolean) => void): () => void
    // Keep the compact window above other windows (e.g. the poker client).
    getPinned(): Promise<boolean>
    setPinned(pinned: boolean): void
  }
  tags: {
    list(): Promise<Tag[]>
    create(name: string): Promise<Tag>
    remove(id: number): Promise<void>
  }
  players: {
    list(): Promise<PlayerSummary[]>
    get(id: number): Promise<Player | null>
    save(input: PlayerInput): Promise<Result<Player>>
    remove(id: number): Promise<void>
  }
  sessions: {
    list(): Promise<Session[]>
    active(): Promise<Session | null>
    start(): Promise<Session>
    saveNotes(id: number, notes: string): Promise<void>
    end(id: number, bankroll: number | null, handsPlayed: number | null): Promise<void>
    cancel(id: number): Promise<void>
    update(edit: SessionEdit): Promise<void>
    remove(id: number): Promise<void>
  }
}
