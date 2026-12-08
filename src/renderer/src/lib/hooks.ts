import { useEffect, useState } from 'react'
import { parseIso } from './utils'

/** Minutes elapsed since an ISO start time, re-rendering every 30s. */
export function useElapsed(startIso: string | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!startIso) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(id)
  }, [startIso])
  return startIso ? (now - parseIso(startIso).getTime()) / 60000 : 0
}
