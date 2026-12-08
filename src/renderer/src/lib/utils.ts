import type { CSSProperties } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

// Stored timestamps are naive local time ("2026-07-27T15:20:12"), which JS parses as local.
export function parseIso(iso: string): Date {
  return new Date(iso)
}

export function toIsoLocal(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const money0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const money2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoney(v: number, decimals: 0 | 2 = 0): string {
  return (decimals === 2 ? money2 : money0).format(v)
}

export function formatSigned(v: number, decimals: 0 | 2 = 0): string {
  const s = formatMoney(Math.abs(v), decimals)
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes))
  const h = Math.floor(m / 60)
  return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`
}

export function formatCompact(n: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

export function formatDate(d: Date, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
  return d.toLocaleDateString('en-US', opts)
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

export function relativeTime(d: Date): string {
  const diff = (Date.now() - d.getTime()) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return formatDate(d, { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' })
}

export function initials(name: string): string {
  const parts = name.trim().split(/[\s_\-.]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.trim().slice(0, 2).toUpperCase() || '?'
}

const AVATAR_HUES = [252, 220, 190, 160, 280, 310, 340, 30]

export function avatarStyle(name: string): CSSProperties {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const hue = AVATAR_HUES[h % AVATAR_HUES.length]
  return { background: `hsl(${hue} 40% 20%)`, color: `hsl(${hue} 85% 82%)` }
}

export function tagStyle(color: string): CSSProperties {
  return {
    background: `color-mix(in srgb, ${color} 15%, transparent)`,
    color,
    borderColor: `color-mix(in srgb, ${color} 35%, transparent)`
  }
}

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function writeLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // per-viewer convenience only
  }
}
