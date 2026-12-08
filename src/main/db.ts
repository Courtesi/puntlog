import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import type { Player, PlayerInput, PlayerSummary, Result, Session, SessionEdit, Tag } from '@shared/types'

export const APP_DIR = path.join(process.env.LOCALAPPDATA ?? path.join(process.env.USERPROFILE ?? '.', 'AppData', 'Local'), 'PlayerTracker')
const DB_PATH = path.join(APP_DIR, 'players.db')

export const TAG_PALETTE = [
  '#e57373', '#ffb74d', '#fff176', '#81c784', '#4db6ac', '#64b5f6',
  '#7986cb', '#ba68c8', '#f06292', '#a1887f', '#90a4ae', '#4dd0e1'
]

let db: Database.Database

// Timestamps are stored as naive local ISO strings (no offset); existing rows use this format.
export function nowIso(): string {
  const d = new Date()
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function openDatabase(): void {
  fs.mkdirSync(APP_DIR, { recursive: true })
  db = new Database(DB_PATH)
  db.pragma('foreign_keys = ON')
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      notes TEXT DEFAULT '',
      created_at TEXT,
      updated_at TEXT
    );
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      color TEXT
    );
    CREATE TABLE IF NOT EXISTS player_tags (
      player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (player_id, tag_id)
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      start_time TEXT NOT NULL,
      end_time TEXT,
      notes TEXT DEFAULT '',
      bankroll REAL,
      hands_played INTEGER
    );
  `)

  // Migrate older databases that predate the color column.
  const cols = db.prepare('PRAGMA table_info(tags)').all() as { name: string }[]
  if (!cols.some((c) => c.name === 'color')) {
    db.exec('ALTER TABLE tags ADD COLUMN color TEXT')
  }
  const uncolored = db.prepare('SELECT id FROM tags WHERE color IS NULL ORDER BY id').all() as { id: number }[]
  const setColor = db.prepare('UPDATE tags SET color = ? WHERE id = ?')
  uncolored.forEach((row, i) => setColor.run(TAG_PALETTE[i % TAG_PALETTE.length], row.id))

  // Deposits/withdrawals move the bankroll without being poker results.
  const sessionCols = db.prepare('PRAGMA table_info(sessions)').all() as { name: string }[]
  if (!sessionCols.some((c) => c.name === 'transfer')) {
    db.exec('ALTER TABLE sessions ADD COLUMN transfer INTEGER NOT NULL DEFAULT 0')
  }
}

export function closeDatabase(): void {
  db?.close()
}

// ---------- Tags ----------

export function listTags(): Tag[] {
  return db.prepare('SELECT id, name, color FROM tags ORDER BY name COLLATE NOCASE').all() as Tag[]
}

export function createTag(rawName: string): Tag {
  const name = rawName.trim()
  const existing = db.prepare('SELECT id, name, color FROM tags WHERE name = ? COLLATE NOCASE').get(name) as Tag | undefined
  if (existing) return existing
  const count = (db.prepare('SELECT COUNT(*) AS n FROM tags').get() as { n: number }).n
  const color = TAG_PALETTE[count % TAG_PALETTE.length]
  const info = db.prepare('INSERT INTO tags (name, color) VALUES (?, ?)').run(name, color)
  return { id: Number(info.lastInsertRowid), name, color }
}

export function deleteTag(id: number): void {
  db.prepare('DELETE FROM tags WHERE id = ?').run(id)
}

// ---------- Players ----------

function tagIdsByPlayer(): Map<number, number[]> {
  const rows = db.prepare('SELECT player_id, tag_id FROM player_tags').all() as { player_id: number; tag_id: number }[]
  const map = new Map<number, number[]>()
  for (const r of rows) {
    const list = map.get(r.player_id) ?? []
    list.push(r.tag_id)
    map.set(r.player_id, list)
  }
  return map
}

export function listPlayers(): PlayerSummary[] {
  const rows = db.prepare('SELECT id, name, updated_at FROM players ORDER BY name COLLATE NOCASE').all() as {
    id: number
    name: string
    updated_at: string | null
  }[]
  const tags = tagIdsByPlayer()
  return rows.map((r) => ({ id: r.id, name: r.name, tagIds: tags.get(r.id) ?? [], updatedAt: r.updated_at }))
}

export function getPlayer(id: number): Player | null {
  const row = db.prepare('SELECT id, name, notes, created_at, updated_at FROM players WHERE id = ?').get(id) as
    | { id: number; name: string; notes: string | null; created_at: string | null; updated_at: string | null }
    | undefined
  if (!row) return null
  const tagIds = (db.prepare('SELECT tag_id FROM player_tags WHERE player_id = ?').all(id) as { tag_id: number }[]).map((r) => r.tag_id)
  return { id: row.id, name: row.name, notes: row.notes ?? '', tagIds, createdAt: row.created_at, updatedAt: row.updated_at }
}

export function savePlayer(input: PlayerInput): Result<Player> {
  const name = input.name.trim()
  if (!name) return { ok: false, error: 'Please enter a player name.' }
  const now = nowIso()
  try {
    const id = db.transaction(() => {
      let playerId = input.id
      if (playerId === null) {
        const info = db
          .prepare('INSERT INTO players (name, notes, created_at, updated_at) VALUES (?, ?, ?, ?)')
          .run(name, input.notes, now, now)
        playerId = Number(info.lastInsertRowid)
      } else {
        db.prepare('UPDATE players SET name = ?, notes = ?, updated_at = ? WHERE id = ?').run(name, input.notes, now, playerId)
      }
      db.prepare('DELETE FROM player_tags WHERE player_id = ?').run(playerId)
      const insertTag = db.prepare('INSERT OR IGNORE INTO player_tags (player_id, tag_id) VALUES (?, ?)')
      for (const tagId of input.tagIds) insertTag.run(playerId, tagId)
      return playerId
    })()
    return { ok: true, value: getPlayer(id)! }
  } catch (e) {
    if (e instanceof Error && 'code' in e && String(e.code).startsWith('SQLITE_CONSTRAINT')) {
      return { ok: false, error: `A player named '${name}' already exists.` }
    }
    throw e
  }
}

export function deletePlayer(id: number): void {
  db.prepare('DELETE FROM players WHERE id = ?').run(id)
}

// ---------- Sessions ----------

interface SessionRow {
  id: number
  start_time: string
  end_time: string | null
  notes: string | null
  bankroll: number | null
  hands_played: number | null
  transfer: number
}

function toSession(r: SessionRow): Session {
  return {
    id: r.id,
    startTime: r.start_time,
    endTime: r.end_time,
    notes: r.notes ?? '',
    bankroll: r.bankroll,
    handsPlayed: r.hands_played,
    transfer: r.transfer === 1
  }
}

const SESSION_COLS = 'id, start_time, end_time, notes, bankroll, hands_played, transfer'

export function listCompletedSessions(): Session[] {
  const rows = db
    .prepare(`SELECT ${SESSION_COLS} FROM sessions WHERE end_time IS NOT NULL ORDER BY start_time ASC`)
    .all() as SessionRow[]
  return rows.map(toSession)
}

export function getActiveSession(): Session | null {
  const row = db
    .prepare(`SELECT ${SESSION_COLS} FROM sessions WHERE end_time IS NULL ORDER BY id DESC LIMIT 1`)
    .get() as SessionRow | undefined
  return row ? toSession(row) : null
}

export function startSession(): Session {
  const active = getActiveSession()
  if (active) return active
  const info = db.prepare("INSERT INTO sessions (start_time, notes) VALUES (?, '')").run(nowIso())
  return toSession(db.prepare(`SELECT ${SESSION_COLS} FROM sessions WHERE id = ?`).get(info.lastInsertRowid) as SessionRow)
}

export function saveSessionNotes(id: number, notes: string): void {
  db.prepare('UPDATE sessions SET notes = ? WHERE id = ?').run(notes, id)
}

export function endSession(id: number, bankroll: number | null, handsPlayed: number | null): void {
  db.prepare('UPDATE sessions SET end_time = ?, bankroll = ?, hands_played = ? WHERE id = ?').run(nowIso(), bankroll, handsPlayed, id)
}

export function deleteSession(id: number): void {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id)
}

export function updateSession(edit: SessionEdit): void {
  db.prepare(
    'UPDATE sessions SET start_time = ?, end_time = ?, notes = ?, bankroll = ?, hands_played = ?, transfer = ? WHERE id = ?'
  ).run(edit.startTime, edit.endTime, edit.notes, edit.bankroll, edit.handsPlayed, edit.transfer ? 1 : 0, edit.id)
}
