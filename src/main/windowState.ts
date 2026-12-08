import fs from 'node:fs'
import path from 'node:path'
import { screen, type BrowserWindow, type Rectangle } from 'electron'
import { APP_DIR } from './db'

// %LOCALAPPDATA%\PlayerTracker\window-state.json: where the user last left each window mode.
const STATE_PATH = path.join(APP_DIR, 'window-state.json')

export const FULL_MIN = { width: 900, height: 600 }
export const COMPACT_MIN = { width: 260, height: 360 }
const FULL_DEFAULT = { width: 1280, height: 820 }
const COMPACT_DEFAULT = { width: 300, height: 480 }

interface WindowState {
  full?: Rectangle
  fullMaximized?: boolean
  compact?: Rectangle
  pinned?: boolean
}

let state: WindowState = {}

export function loadWindowState(): void {
  try {
    state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8')) as WindowState
  } catch {
    state = {}
  }
}

function persist(): void {
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(state), 'utf-8')
  } catch {
    // losing a remembered window position is harmless
  }
}

// A saved rectangle is only reused if it still overlaps a connected display.
function onScreen(b: Rectangle | undefined): Rectangle | undefined {
  if (!b) return undefined
  const visible = screen.getAllDisplays().some(({ workArea: w }) => {
    const overlapW = Math.min(b.x + b.width, w.x + w.width) - Math.max(b.x, w.x)
    const overlapH = Math.min(b.y + b.height, w.y + w.height) - Math.max(b.y, w.y)
    return overlapW >= 100 && overlapH >= 100
  })
  return visible ? b : undefined
}

export function fullBounds(): { bounds: Partial<Rectangle>; maximized: boolean } {
  return { bounds: onScreen(state.full) ?? FULL_DEFAULT, maximized: state.fullMaximized ?? false }
}

/**
 * Saved compact bounds, or a default size docked to the top-right of the display the window is on
 * (the primary display when there's no window position yet, e.g. first launch mid-session).
 */
export function compactBounds(near?: Partial<Rectangle>): Rectangle {
  const saved = onScreen(state.compact)
  if (saved) return saved
  const hasPosition = near?.x !== undefined && near.y !== undefined && near.width !== undefined && near.height !== undefined
  const { workArea: w } = hasPosition ? screen.getDisplayMatching(near as Rectangle) : screen.getPrimaryDisplay()
  const height = Math.min(COMPACT_DEFAULT.height, w.height - 32)
  return { x: w.x + w.width - COMPACT_DEFAULT.width - 16, y: w.y + 16, width: COMPACT_DEFAULT.width, height }
}

export function rememberBounds(win: BrowserWindow, compact: boolean): void {
  if (win.isMinimized()) return
  if (compact) {
    state.compact = win.getBounds()
  } else {
    state.fullMaximized = win.isMaximized()
    state.full = win.isMaximized() ? win.getNormalBounds() : win.getBounds()
  }
  persist()
}

export function isPinned(): boolean {
  return state.pinned ?? false
}

export function setPinned(pinned: boolean): void {
  state.pinned = pinned
  persist()
}
