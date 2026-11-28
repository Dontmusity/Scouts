import type { EventMatch, EventRanking } from '../types/tba'
import { computeOpr } from './opr'

/**
 * Persona del equipo que puede hacer scouting. `id` es el mismo nombre que el
 * scout escribe en el formulario — o sea, la columna `scoutName` del CSV —
 * para que su horario y sus registros se puedan cruzar.
 */
export interface Scout {
  id: string
  /** Comprometido: quiere hacer scouting de verdad: más turnos y los equipos más importantes. */
  starred: boolean
  /** Se puede desactivar a alguien sin borrarlo (p. ej. no vino ese día). */
  available: boolean
}

export interface ScheduleSettings {
  /** Partidos por bloque (6 ≈ 1 hora en FRC). */
  blockSize: number
  /** Bloques seguidos que puede hacer un comprometido antes de descansar. Los demás: 1. */
  starredMaxConsecutive: number
}

export interface Assignment {
  matchNumber: number
  /** Mejor hora conocida al generar (epoch ms), null si la fuente no la publica. */
  time: number | null
  block: number
  alliance: 'red' | 'blue'
  /** Posición en la alianza (1-3 FRC, 1-2 FTC). */
  station: number
  teamNumber: number
  /** null = no alcanzó la gente para esta posición. */
  scoutId: string | null
  /** 0-1: qué tan importante es ver a este equipo (fuerza + relevancia para nosotros). */
  priority: number
}

export interface ScoutSchedule {
  generatedAt: number
  eventId: string
  settings: ScheduleSettings
  scouts: Scout[]
  assignments: Assignment[]
}

export const sameScout = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()

/**
 * Importancia por equipo: fuerza (ranking u OPR) + relevancia (juega con o
 * contra nosotros en algún partido pendiente desde ese momento).
 */
function teamStrength(matches: EventMatch[], rankings: EventRanking[]): Map<number, number> {
  const out = new Map<number, number>()
  if (rankings.length > 0) {
    const n = rankings.length
    for (const r of rankings) out.set(r.teamNumber, n === 1 ? 1 : 1 - (r.rank - 1) / (n - 1))
    return out
  }
  const opr = computeOpr(matches)
  const vals = [...opr.values()]
  if (vals.length === 0) return out
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  for (const [t, v] of opr) out.set(t, max === min ? 0.5 : (v - min) / (max - min))
  return out
}

export function generateSchedule(opts: {
  matches: EventMatch[]
  rankings: EventRanking[]
  scouts: Scout[]
  settings: ScheduleSettings
  us: number
  eventId: string
  timeOf: (matchNumber: number) => number | null
}): ScoutSchedule {
  const { rankings, settings, us, eventId, timeOf } = opts
  const matches = opts.matches.slice().sort((a, b) => a.matchNumber - b.matchNumber)
  const scouts = opts.scouts.filter((s) => s.available && s.id.trim())
  const strength = teamStrength(matches, rankings)
  const blockSize = Math.max(1, Math.round(settings.blockSize))
  const starredMax = Math.max(1, Math.round(settings.starredMaxConsecutive))

  // Equipos que nos tocan como aliados/rivales en partidos desde el índice i en adelante.
  const relevantFrom = (i: number) => {
    const set = new Set<number>()
    for (const m of matches.slice(i)) {
      if (m.red.includes(us) || m.blue.includes(us)) [...m.red, ...m.blue].forEach((t) => set.add(t))
    }
    set.delete(us)
    return set
  }

  const load = new Map(scouts.map((s) => [s.id, 0]))
  const streak = new Map(scouts.map((s) => [s.id, 0]))
  const assignments: Assignment[] = []

  for (let start = 0, block = 0; start < matches.length; start += blockSize, block++) {
    const chunk = matches.slice(start, start + blockSize)
    const slots = Math.max(...chunk.map((m) => m.red.length + m.blue.length))

    // ¿Quién puede este bloque? Los normales descansan después de cada bloque;
    // los comprometidos pueden encadenar hasta `starredMax`.
    const rested = (s: Scout) => (streak.get(s.id) ?? 0) < (s.starred ? starredMax : 1)
    // Los comprometidos pesan doble: a igual carga, ellos van primero y terminan con ~2× turnos.
    const score = (s: Scout) => (load.get(s.id) ?? 0) / (s.starred ? 2 : 1)
    const order = (list: Scout[]) => list.slice().sort((a, b) => score(a) - score(b) || Number(b.starred) - Number(a.starred))
    let group = order(scouts.filter(rested)).slice(0, slots)
    // Si con el descanso no alcanza la gente, se completa con quien menos ha hecho.
    if (group.length < slots) {
      const extra = order(scouts.filter((s) => !group.includes(s))).slice(0, slots - group.length)
      group = [...group, ...extra]
    }
    // En el grupo, los comprometidos primero: se quedan con los equipos más importantes.
    group.sort((a, b) => Number(b.starred) - Number(a.starred) || score(a) - score(b))

    const relevant = relevantFrom(start)
    chunk.forEach((m) => {
      const robots = [
        ...m.red.map((t, i) => ({ t, alliance: 'red' as const, station: i + 1 })),
        ...m.blue.map((t, i) => ({ t, alliance: 'blue' as const, station: i + 1 })),
      ].map((r) => ({
        ...r,
        priority: Math.min(1, 0.6 * (strength.get(r.t) ?? 0.5) + (relevant.has(r.t) ? 0.4 : 0) + (r.t === us ? 0.2 : 0)),
      }))
      robots.sort((a, b) => b.priority - a.priority)
      robots.forEach((r, i) =>
        assignments.push({
          matchNumber: m.matchNumber,
          time: timeOf(m.matchNumber),
          block,
          alliance: r.alliance,
          station: r.station,
          teamNumber: r.t,
          scoutId: group[i]?.id ?? null,
          priority: Math.round(r.priority * 100) / 100,
        }),
      )
    })

    for (const s of scouts) {
      if (group.includes(s)) {
        load.set(s.id, (load.get(s.id) ?? 0) + chunk.length)
        streak.set(s.id, (streak.get(s.id) ?? 0) + 1)
      } else streak.set(s.id, 0)
    }
  }

  return { generatedAt: Date.now(), eventId, settings, scouts: opts.scouts, assignments }
}

/** Valida un horario importado de archivo (lo manda el admin por WhatsApp/Drive). */
export function parseSchedule(raw: unknown): ScoutSchedule {
  const o = raw as Partial<ScoutSchedule> | null
  if (!o || !Array.isArray(o.assignments) || !Array.isArray(o.scouts) || typeof o.generatedAt !== 'number') {
    throw new Error('El archivo no es un horario de scouting válido.')
  }
  for (const a of o.assignments) {
    if (typeof a?.matchNumber !== 'number' || typeof a?.teamNumber !== 'number' || (a.alliance !== 'red' && a.alliance !== 'blue')) {
      throw new Error('El horario tiene partidos con formato inválido.')
    }
  }
  return o as ScoutSchedule
}

// ───────────────────────── Exportaciones ─────────────────────────

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (ms: number | null) => (ms ? new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—')
const day = (ms: number | null) => (ms ? new Date(ms).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }) : '')
const allianceEs = (a: 'red' | 'blue') => (a === 'red' ? 'Roja' : 'Azul')
const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

export const safeFile = (s: string) => s.trim().replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'scout'

/** Turno continuo de un scout: partidos seguidos del mismo bloque. */
export interface Shift {
  block: number
  start: number | null
  end: number | null
  rows: Assignment[]
}

export function personalShifts(schedule: ScoutSchedule, scoutId: string): Shift[] {
  const mine = schedule.assignments.filter((a) => a.scoutId && sameScout(a.scoutId, scoutId))
  const byBlock = new Map<number, Assignment[]>()
  for (const a of mine) byBlock.set(a.block, [...(byBlock.get(a.block) ?? []), a])
  return [...byBlock.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([block, rows]) => {
      rows.sort((a, b) => a.matchNumber - b.matchNumber)
      const times = rows.map((r) => r.time).filter((t): t is number => t !== null)
      return { block, rows, start: times.length ? Math.min(...times) : null, end: times.length ? Math.max(...times) : null }
    })
}

/** Mismo estilo que el CSV de partidos; scoutName = ID del scout. */
export function scheduleCsv(rows: Assignment[]): string {
  const header = ['matchNumber', 'matchTime', 'block', 'alliance', 'station', 'teamNumber', 'scoutName', 'priority']
  const body = rows
    .slice()
    .sort((a, b) => a.matchNumber - b.matchNumber || a.alliance.localeCompare(b.alliance) || a.station - b.station)
    .map((a) => [a.matchNumber, a.time ? new Date(a.time).toISOString() : '', a.block + 1, a.alliance, a.station, a.teamNumber, a.scoutId ?? '', a.priority])
  return [header, ...body].map((r) => r.map(csvCell).join(',')).join('\n')
}

/** Calendario: un evento por turno con alarma 15 min antes. */
export function personalIcs(scoutId: string, shifts: Shift[], eventId: string, matchMinutes: number): string {
  const stamp = (ms: number) => {
    const d = new Date(ms)
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`
  }
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scouts//Horario de scouting//ES', 'CALSCALE:GREGORIAN']
  for (const s of shifts) {
    if (!s.start || !s.end) continue
    const desc = s.rows.map((r) => `P${r.matchNumber} ${hm(r.time)} · ${r.teamNumber} (${allianceEs(r.alliance)} ${r.station})`).join('\\n')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeFile(eventId)}-${safeFile(scoutId)}-${s.block}@scouts`,
      `DTSTAMP:${stamp(Date.now())}`,
      `DTSTART:${stamp(s.start - 10 * 60e3)}`,
      `DTEND:${stamp(s.end + matchMinutes * 60e3)}`,
      `SUMMARY:Scouting · P${s.rows[0].matchNumber}–P${s.rows[s.rows.length - 1].matchNumber}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Turno de scouting',
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}

/** Página imprimible (PDF desde el diálogo de imprimir). */
export function printHtml(title: string, subtitle: string, sections: { heading: string; rows: string[][] }[], header: string[]): string {
  const table = (rows: string[][]) =>
    `<table><thead><tr>${header.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows
      .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>`
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
body{font-family:system-ui,sans-serif;margin:24px;color:#111}
h1{margin:0;font-size:24px}p{margin:4px 0 16px;color:#555}
h2{font-size:16px;margin:18px 0 6px}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f1f1f1}
tr{break-inside:avoid}
</style></head><body><h1>${esc(title)}</h1><p>${esc(subtitle)}</p>${sections
    .map((s) => `${s.heading ? `<h2>${esc(s.heading)}</h2>` : ''}${table(s.rows)}`)
    .join('')}<script>onload=()=>setTimeout(()=>print(),200)</script></body></html>`
}

export function personalRows(shifts: Shift[]): { heading: string; rows: string[][] }[] {
  return shifts.map((s, i) => ({
    heading: `Turno ${i + 1} · ${day(s.start)} ${hm(s.start)}–${hm(s.end)}`,
    rows: s.rows.map((r) => [`P${r.matchNumber}`, hm(r.time), String(r.teamNumber), `${allianceEs(r.alliance)} ${r.station}`]),
  }))
}

/** Imagen PNG del horario personal (para guardar en galería o mandar por WhatsApp). */
export async function personalPng(scoutId: string, subtitle: string, shifts: Shift[]): Promise<Blob> {
  const W = 720
  const rowH = 38
  const rowsCount = shifts.reduce((n, s) => n + s.rows.length + 1.4, 0)
  const H = Math.ceil(150 + rowsCount * rowH + 40)
  const c = document.createElement('canvas')
  c.width = W * 2
  c.height = H * 2
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.fillStyle = '#0b1220'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#ffffff'
  g.font = '800 30px system-ui, sans-serif'
  g.fillText(`Horario de ${scoutId}`, 32, 56)
  g.fillStyle = '#9aa4b2'
  g.font = '16px system-ui, sans-serif'
  g.fillText(subtitle, 32, 86)
  let y = 130
  if (shifts.length === 0) {
    g.fillStyle = '#ffffff'
    g.fillText('Sin turnos asignados.', 32, y)
  }
  shifts.forEach((s, i) => {
    g.fillStyle = '#5ac8fa'
    g.font = '700 17px system-ui, sans-serif'
    g.fillText(`Turno ${i + 1} · ${day(s.start)} ${hm(s.start)}–${hm(s.end)}`, 32, y)
    y += rowH * 0.9
    for (const r of s.rows) {
      g.fillStyle = r.alliance === 'red' ? '#3a1820' : '#16264a'
      g.beginPath()
      g.roundRect(32, y - 26, W - 64, rowH - 6, 8)
      g.fill()
      g.fillStyle = '#ffffff'
      g.font = '700 18px ui-monospace, monospace'
      g.fillText(`P${r.matchNumber}`, 46, y)
      g.fillText(hm(r.time), 130, y)
      g.fillText(String(r.teamNumber), 280, y)
      g.font = '16px system-ui, sans-serif'
      g.fillText(`Alianza ${allianceEs(r.alliance).toLowerCase()} ${r.station}`, 400, y)
      y += rowH
    }
    y += rowH * 0.5
  })
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo crear la imagen'))), 'image/png'))
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function openPrint(html: string) {
  const w = window.open('', '_blank')
  if (!w) {
    // Bloqueador de ventanas: se descarga el HTML para abrirlo e imprimir desde ahí.
    downloadBlob('horario.html', new Blob([html], { type: 'text/html' }))
    return
  }
  w.document.write(html)
  w.document.close()
}
