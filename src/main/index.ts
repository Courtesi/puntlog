import path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import type { PlayerInput, SessionEdit } from '@shared/types'
import * as db from './db'
import * as ws from './windowState'

let win: BrowserWindow | null = null
let closeConfirmed = false
// Compact mode is the small always-at-hand window used while a session is running.
let compact = false

function iconPath(): string {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar.unpacked', 'resources', 'icon.ico')
    : path.join(__dirname, '../../resources/icon.ico')
}

function applyCompact(next: boolean): void {
  if (!win || next === compact) return
  ws.rememberBounds(win, compact)
  compact = next
  if (compact) {
    if (win.isMaximized()) win.unmaximize()
    win.setMinimumSize(ws.COMPACT_MIN.width, ws.COMPACT_MIN.height)
    win.setBounds(ws.compactBounds(win.getBounds()))
    win.setAlwaysOnTop(ws.isPinned())
  } else {
    win.setAlwaysOnTop(false)
    const { bounds, maximized } = ws.fullBounds()
    win.setMinimumSize(ws.FULL_MIN.width, ws.FULL_MIN.height)
    win.setBounds({ ...win.getBounds(), ...bounds })
    if (maximized) win.maximize()
  }
  win.webContents.send('window:compact', compact)
}

function createWindow(): void {
  // Reopen straight into compact mode if a session was left running.
  compact = db.getActiveSession() !== null
  const full = ws.fullBounds()
  win = new BrowserWindow({
    ...(compact ? ws.compactBounds(full.bounds) : full.bounds),
    minWidth: compact ? ws.COMPACT_MIN.width : ws.FULL_MIN.width,
    minHeight: compact ? ws.COMPACT_MIN.height : ws.FULL_MIN.height,
    alwaysOnTop: compact && ws.isPinned(),
    frame: false,
    show: false,
    backgroundColor: '#09090b',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  win.once('ready-to-show', () => {
    if (!compact && full.maximized) win?.maximize()
    win?.show()
  })
  win.on('maximize', () => win?.webContents.send('window:maximized', true))
  win.on('unmaximize', () => win?.webContents.send('window:maximized', false))

  // Let the renderer run its unsaved-changes guard before the window goes away.
  win.on('close', (e) => {
    if (closeConfirmed) {
      if (win) ws.rememberBounds(win, compact)
      return
    }
    e.preventDefault()
    win?.webContents.send('window:close-requested')
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.on('window:minimize', () => win?.minimize())
  ipcMain.on('window:toggle-maximize', () => (win?.isMaximized() ? win.unmaximize() : win?.maximize()))
  ipcMain.on('window:close', () => win?.close())
  ipcMain.on('window:confirm-close', () => {
    closeConfirmed = true
    win?.close()
  })
  ipcMain.handle('window:get-compact', () => compact)
  ipcMain.on('window:set-compact', (_e, next: boolean) => applyCompact(next))
  ipcMain.handle('window:get-pinned', () => ws.isPinned())
  ipcMain.on('window:set-pinned', (_e, pinned: boolean) => {
    ws.setPinned(pinned)
    if (compact) win?.setAlwaysOnTop(pinned)
  })

  ipcMain.handle('tags:list', () => db.listTags())
  ipcMain.handle('tags:create', (_e, name: string) => db.createTag(name))
  ipcMain.handle('tags:remove', (_e, id: number) => db.deleteTag(id))

  ipcMain.handle('players:list', () => db.listPlayers())
  ipcMain.handle('players:get', (_e, id: number) => db.getPlayer(id))
  ipcMain.handle('players:save', (_e, input: PlayerInput) => db.savePlayer(input))
  ipcMain.handle('players:remove', (_e, id: number) => db.deletePlayer(id))

  ipcMain.handle('sessions:list', () => db.listCompletedSessions())
  ipcMain.handle('sessions:active', () => db.getActiveSession())
  ipcMain.handle('sessions:start', () => db.startSession())
  ipcMain.handle('sessions:save-notes', (_e, id: number, notes: string) => db.saveSessionNotes(id, notes))
  ipcMain.handle('sessions:end', (_e, id: number, bankroll: number | null, hands: number | null) => db.endSession(id, bankroll, hands))
  ipcMain.handle('sessions:cancel', (_e, id: number) => db.deleteSession(id))
  ipcMain.handle('sessions:update', (_e, edit: SessionEdit) => db.updateSession(edit))
  ipcMain.handle('sessions:remove', (_e, id: number) => db.deleteSession(id))
}

// Matches build.appId, so the taskbar groups the window under the app's own icon.
app.setAppUserModelId('com.curtis.playertracker')

// Only one copy may run: a second launch exits immediately and the first one comes to the front.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })

  app
    .whenReady()
    .then(() => {
      db.openDatabase()
      ws.loadWindowState()
      registerIpc()
      createWindow()
    })
    .catch((err: unknown) => {
      // Without this a startup failure leaves a windowless process holding the single-instance
      // lock, so every later launch would silently exit.
      dialog.showErrorBox('Player Tracker could not start', err instanceof Error ? (err.stack ?? err.message) : String(err))
      app.exit(1)
    })
}

app.on('window-all-closed', () => {
  db.closeDatabase()
  app.quit()
})
