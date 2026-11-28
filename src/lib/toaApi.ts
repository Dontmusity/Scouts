/**
 * Cliente de The Orange Alliance (theorangealliance.org) — datos de FTC.
 *
 * Basado en la API v3 de TOA: base https://theorangealliance.org/api, headers
 * `X-TOA-Key` (llave gratuita de tu cuenta TOA) y `X-Application-Origin` (nombre
 * de la app). Claves de evento con forma "2425-USCA-SDQ1" (temporada + región + código).
 *
 * NO se pudo verificar contra la API real desde el entorno donde se escribió
 * (sin acceso de red al dominio), así que todo se lee de forma tolerante
 * (varios nombres de campo posibles) y los errores se explican en español.
 * Si TOA cambió el formato o dejó de publicar una temporada, FTCScout sigue
 * siendo la fuente por defecto.
 */
import type { EventMatch, EventRanking, EventTeam } from '../types/tba'

const BASE = 'https://theorangealliance.org/api'
const ORIGIN = 'TamanKeet-Scouting'

type Obj = Record<string, unknown>
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
const pick = (o: Obj, keys: string[]): unknown => keys.map((k) => o[k]).find((v) => v !== undefined && v !== null && v !== '')

/** "2425-USCA-SDQ1-R" / "2425" / 18225 → 18225 */
const teamNumberOf = (o: Obj): number | null => {
  const direct = num(pick(o, ['team_number', 'teamNumber']))
  if (direct !== null) return direct
  const key = pick(o, ['team_key', 'teamKey'])
  if (typeof key === 'string' || typeof key === 'number') return num(String(key).replace(/\D+$/, '').split('-').pop())
  const team = o.team
  return team && typeof team === 'object' ? teamNumberOf(team as Obj) : null
}

async function toaGet<T>(path: string, apiKey: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', 'X-TOA-Key': apiKey, 'X-Application-Origin': ORIGIN },
  })
  if (res.status === 401 || res.status === 403) throw new Error('Llave de The Orange Alliance inválida o faltante. Revísala en tu cuenta de theorangealliance.org.')
  if (res.status === 404) throw new Error('The Orange Alliance no encontró ese evento. Revisa la clave (p. ej. 2425-USCA-SDQ1).')
  if (!res.ok) throw new Error(`The Orange Alliance respondió ${res.status}.`)
  return res.json() as Promise<T>
}

const asList = (raw: unknown): Obj[] => (Array.isArray(raw) ? raw.filter((x): x is Obj => !!x && typeof x === 'object') : [])

export async function fetchToaTeams(eventKey: string, apiKey: string): Promise<EventTeam[]> {
  const raw = await toaGet<unknown>(`/event/${encodeURIComponent(eventKey.trim())}/teams`, apiKey)
  const teams = asList(raw)
    .map((p) => {
      const t = (p.team && typeof p.team === 'object' ? p.team : p) as Obj
      const n = teamNumberOf(p)
      const name = pick(t, ['team_name_short', 'team_name_long', 'nickname', 'name'])
      return n === null ? null : { teamNumber: n, name: typeof name === 'string' ? name : '' }
    })
    .filter((t): t is EventTeam => t !== null)
  if (teams.length === 0) throw new Error('The Orange Alliance no tiene equipos para ese evento.')
  return teams.sort((a, b) => a.teamNumber - b.teamNumber)
}

export async function fetchToaRankings(eventKey: string, apiKey: string): Promise<EventRanking[]> {
  const raw = await toaGet<unknown>(`/event/${encodeURIComponent(eventKey.trim())}/rankings`, apiKey)
  return asList(raw)
    .map((r) => {
      const n = teamNumberOf(r)
      const rank = num(pick(r, ['rank']))
      if (n === null || rank === null) return null
      return {
        rank,
        teamNumber: n,
        wins: num(r.wins) ?? 0,
        losses: num(r.losses) ?? 0,
        ties: num(r.ties) ?? 0,
        rp: num(pick(r, ['ranking_points', 'rp', 'sort_order1'])),
      }
    })
    .filter((r): r is EventRanking => r !== null)
    .sort((a, b) => a.rank - b.rank)
}

const toMs = (v: unknown): number | null => {
  if (typeof v !== 'string' || !v) return null
  const ms = Date.parse(v)
  return Number.isFinite(ms) ? ms : null
}

/** Solo calificación, igual que TBA/FTCScout: los números de playoff no coinciden con lo que escribe el scout. */
export async function fetchToaMatches(eventKey: string, apiKey: string): Promise<EventMatch[]> {
  const raw = await toaGet<unknown>(`/event/${encodeURIComponent(eventKey.trim())}/matches`, apiKey)
  return asList(raw)
    .filter((m) => {
      const level = num(m.tournament_level)
      const name = String(pick(m, ['match_name', 'name']) ?? '')
      return level === 1 || /qual/i.test(name) || (level === null && !name)
    })
    .map((m) => {
      const name = String(pick(m, ['match_name', 'name']) ?? '')
      const key = String(pick(m, ['match_key']) ?? '')
      const matchNumber = num(name.match(/(\d+)\s*$/)?.[1]) ?? num(key.match(/Q0*(\d+)/i)?.[1])
      if (matchNumber === null) return null
      // Estación 11/12(/13) = roja, 21/22(/23) = azul
      const parts = asList(m.participants)
        .map((p) => ({ n: teamNumberOf(p), station: num(p.station) ?? 0 }))
        .filter((p): p is { n: number; station: number } => p.n !== null)
        .sort((a, b) => a.station - b.station)
      const played = num(m.play_number) !== 0 && (num(m.red_score) !== null || num(m.blue_score) !== null)
      const redScore = num(m.red_score)
      const blueScore = num(m.blue_score)
      // TOA guarda 0–0 en partidos aún no jugados: sin hora real ni resultado, se tratan como pendientes.
      const hasResult = played && !(redScore === 0 && blueScore === 0 && !m.prestart_time)
      return {
        matchNumber,
        red: parts.filter((p) => p.station < 20).map((p) => p.n),
        blue: parts.filter((p) => p.station >= 20).map((p) => p.n),
        redScore: hasResult ? redScore : null,
        blueScore: hasResult ? blueScore : null,
        redBreakdown: null,
        blueBreakdown: null,
        scheduledTime: toMs(m.scheduled_time),
        predictedTime: null,
        actualTime: toMs(m.prestart_time),
      } satisfies EventMatch
    })
    .filter((m): m is NonNullable<typeof m> => m !== null)
    .sort((a, b) => a.matchNumber - b.matchNumber)
}
