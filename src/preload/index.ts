import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Api } from '@shared/types'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_e: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: Api = {
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
    close: () => ipcRenderer.send('window:close'),
    onMaximizedChange: (cb) => subscribe<boolean>('window:maximized', cb),
    onCloseRequested: (cb) => subscribe<void>('window:close-requested', cb),
    confirmClose: () => ipcRenderer.send('window:confirm-close'),
    getCompact: () => ipcRenderer.invoke('window:get-compact'),
    setCompact: (compact) => ipcRenderer.send('window:set-compact', compact),
    onCompactChange: (cb) => subscribe<boolean>('window:compact', cb),
    getPinned: () => ipcRenderer.invoke('window:get-pinned'),
    setPinned: (pinned) => ipcRenderer.send('window:set-pinned', pinned)
  },
  tags: {
    list: () => ipcRenderer.invoke('tags:list'),
    create: (name) => ipcRenderer.invoke('tags:create', name),
    remove: (id) => ipcRenderer.invoke('tags:remove', id)
  },
  players: {
    list: () => ipcRenderer.invoke('players:list'),
    get: (id) => ipcRenderer.invoke('players:get', id),
    save: (input) => ipcRenderer.invoke('players:save', input),
    remove: (id) => ipcRenderer.invoke('players:remove', id)
  },
  sessions: {
    list: () => ipcRenderer.invoke('sessions:list'),
    active: () => ipcRenderer.invoke('sessions:active'),
    start: () => ipcRenderer.invoke('sessions:start'),
    saveNotes: (id, notes) => ipcRenderer.invoke('sessions:save-notes', id, notes),
    end: (id, bankroll, hands) => ipcRenderer.invoke('sessions:end', id, bankroll, hands),
    cancel: (id) => ipcRenderer.invoke('sessions:cancel', id),
    update: (edit) => ipcRenderer.invoke('sessions:update', edit),
    remove: (id) => ipcRenderer.invoke('sessions:remove', id)
  }
}

contextBridge.exposeInMainWorld('api', api)
