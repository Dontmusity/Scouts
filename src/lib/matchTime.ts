import { useCallback, useMemo } from 'react'
import type { EventMatch } from '../types/tba'
import type { NexusMatch } from './nexusApi'
import { useEventStore } from '../store/useEventStore'
import { useNexusStore } from '../store/useNexusStore'

/** De dónde sale la hora mostrada — la UI lo usa para etiquetarla ("jugó", "aprox."). */
export type MatchTimeKind = 'actual' | 'estimated' | 'scheduled'

export interface MatchTime {
  time: number
  kind: MatchTimeKind
}

/** Solo partidos de calificación: el cronograma oficial ya filtra playoffs. */
const isQual = (label: string) => !label || /qual|^q\s*\d/i.test(label)

/** # de partido → hora estimada de Nexus (en vivo, con el retraso real del evento). */
export function nexusTimesByMatch(nexus: NexusMatch[]): Map<number, number> {
  const out = new Map<number, number>()
  for (const m of nexus) {
    if (m.matchNumber !== null && m.estimatedTime !== null && isQual(m.label)) out.set(m.matchNumber, m.estimatedTime)
  }
  return out
}

/**
 * Mejor hora conocida del partido: la real si ya se jugó; si no, la estimada
 * de Nexus o TBA (incluye el atraso del evento); si no, la programada.
 */
export function bestMatchTime(m: EventMatch | undefined, nexusTime?: number): MatchTime | null {
  if (m?.actualTime) return { time: m.actualTime, kind: 'actual' }
  if (nexusTime) return { time: nexusTime, kind: 'estimated' }
  if (m?.predictedTime) return { time: m.predictedTime, kind: 'estimated' }
  if (m?.scheduledTime) return { time: m.scheduledTime, kind: 'scheduled' }
  return null
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/** "10:42" si es hoy; "sáb 10:42" otro día del evento. */
export function formatMatchTime(ms: number, now = Date.now()): string {
  const d = new Date(ms)
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  if (sameDay(d, new Date(now))) return hm
  return `${d.toLocaleDateString([], { weekday: 'short' }).replace('.', '')} ${hm}`
}

/** Texto corto con la etiqueta del origen: "10:42", "≈10:42" o "jugó 10:42". */
export function matchTimeLabel(t: MatchTime | null): string {
  if (!t) return ''
  const s = formatMatchTime(t.time)
  return t.kind === 'actual' ? `jugó ${s}` : t.kind === 'estimated' ? `≈${s}` : s
}

/** Devuelve una función # de partido → mejor hora conocida (cronograma oficial + Nexus). */
export function useMatchTimes(): (matchNumber: number | string) => MatchTime | null {
  const eventMatches = useEventStore((s) => s.matches)
  const nexusMatches = useNexusStore((s) => s.matches)
  const byNumber = useMemo(() => new Map(eventMatches.map((m) => [m.matchNumber, m])), [eventMatches])
  const nexusTimes = useMemo(() => nexusTimesByMatch(nexusMatches), [nexusMatches])
  return useCallback(
    (matchNumber) => {
      const n = Number(String(matchNumber).trim())
      if (!Number.isFinite(n)) return null
      return bestMatchTime(byNumber.get(n), nexusTimes.get(n))
    },
    [byNumber, nexusTimes],
  )
}
