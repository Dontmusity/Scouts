import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { EventTeam, EventRanking, EventMatch } from '../types/tba'
import { fetchTbaTeams, fetchTbaRankings, fetchTbaMatches } from '../lib/tbaApi'
import { fetchFtcEventTeams, fetchFtcEventRankings, fetchFtcEventMatches } from '../lib/ftcScoutApi'
import { fetchToaTeams, fetchToaRankings, fetchToaMatches } from '../lib/toaApi'

/** Fuente de datos para FTC: FTCScout (por defecto, sin llave) o The Orange Alliance. */
export type FtcSource = 'ftcscout' | 'toa'

/** Clave del evento activo según liga y fuente (para picklist, horario y nombres de archivo). */
export const activeEventId = (
  s: { tbaEventKey: string; ftcEventCode: string; ftcSource: FtcSource; toaEventKey: string },
  mode: 'FRC' | 'FTC',
): string => (mode === 'FRC' ? s.tbaEventKey : s.ftcSource === 'toa' ? s.toaEventKey : s.ftcEventCode)

// fetch() rechaza con un TypeError genérico ("Failed to fetch" / "NetworkError…")
// cuando no hay conexión — sin esto, ese texto en inglés se mostraba tal cual.
function friendlyError(e: unknown): string {
  if (e instanceof TypeError) return 'Sin conexión — revisa tu red e intenta de nuevo.'
  return e instanceof Error ? e.message : 'Error de sincronización'
}

/** El cronograma es opcional: si falla, se reporta sin tumbar el resto del sync. */
const ok = (matches: EventMatch[]) => ({ matches, scheduleError: null })
const fail = (e: unknown) => ({
  matches: [] as EventMatch[],
  scheduleError: `No se pudo cargar el cronograma: ${friendlyError(e)} El autocompletado de aliados y puntaje no funcionará.`,
})

interface EventState {
  tbaApiKey: string
  tbaEventKey: string
  ftcSeason: number
  ftcEventCode: string
  ftcSource: FtcSource
  /** Llave personal de The Orange Alliance — solo vive en este dispositivo. */
  toaApiKey: string
  /** Clave de evento de TOA, p. ej. "2425-USCA-SDQ1". */
  toaEventKey: string
  teams: EventTeam[]
  rankings: EventRanking[]
  matches: EventMatch[]
  lastSyncedAt: number | null
  syncing: boolean
  error: string | null
  /**
   * Falla del cronograma en particular. Se separa de `error` porque equipos y
   * rankings pueden bajar bien mientras el cronograma falla — antes eso se
   * tragaba en silencio y el autocompletado quedaba muerto sin explicación.
   */
  scheduleError: string | null
  setTbaApiKey: (key: string) => void
  setTbaEventKey: (key: string) => void
  setFtcSeason: (season: number) => void
  setFtcEventCode: (code: string) => void
  setFtcSource: (source: FtcSource) => void
  setToaApiKey: (key: string) => void
  setToaEventKey: (key: string) => void
  syncFrc: () => Promise<void>
  syncFtc: () => Promise<void>
}

export const useEventStore = create<EventState>()(
  persist(
    (set, get) => ({
      tbaApiKey: '',
      tbaEventKey: '',
      ftcSeason: new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1,
      ftcEventCode: '',
      ftcSource: 'ftcscout',
      toaApiKey: '',
      toaEventKey: '',
      teams: [],
      rankings: [],
      matches: [],
      lastSyncedAt: null,
      syncing: false,
      error: null,
      scheduleError: null,

      setTbaApiKey: (tbaApiKey) => set({ tbaApiKey }),
      setTbaEventKey: (tbaEventKey) => set({ tbaEventKey }),
      setFtcSeason: (ftcSeason) => set({ ftcSeason }),
      setFtcEventCode: (ftcEventCode) => set({ ftcEventCode }),
      setFtcSource: (ftcSource) => set({ ftcSource }),
      setToaApiKey: (toaApiKey) => set({ toaApiKey }),
      setToaEventKey: (toaEventKey) => set({ toaEventKey: toaEventKey.trim().toUpperCase() }),

      syncFrc: async () => {
        const { tbaApiKey, tbaEventKey } = get()
        if (!tbaApiKey || !tbaEventKey) return
        set({ syncing: true, error: null, scheduleError: null })
        try {
          const [teams, rankings, schedule] = await Promise.all([
            fetchTbaTeams(tbaEventKey, tbaApiKey),
            fetchTbaRankings(tbaEventKey, tbaApiKey).catch(() => []),
            fetchTbaMatches(tbaEventKey, tbaApiKey).then(ok, fail),
          ])
          set({ teams, rankings, ...schedule, lastSyncedAt: Date.now(), syncing: false })
        } catch (e) {
          set({ error: friendlyError(e), syncing: false })
        }
      },

      syncFtc: async () => {
        const { ftcSeason, ftcEventCode, ftcSource, toaApiKey, toaEventKey } = get()
        const viaToa = ftcSource === 'toa'
        if (viaToa ? !toaApiKey || !toaEventKey : !ftcEventCode) return
        set({ syncing: true, error: null, scheduleError: null })
        try {
          const [teams, rankings, schedule] = await Promise.all(
            viaToa
              ? ([
                  fetchToaTeams(toaEventKey, toaApiKey),
                  fetchToaRankings(toaEventKey, toaApiKey).catch(() => []),
                  fetchToaMatches(toaEventKey, toaApiKey).then(ok, fail),
                ] as const)
              : ([
                  fetchFtcEventTeams(ftcSeason, ftcEventCode),
                  fetchFtcEventRankings(ftcSeason, ftcEventCode).catch(() => []),
                  fetchFtcEventMatches(ftcSeason, ftcEventCode).then(ok, fail),
                ] as const),
          )
          set({ teams, rankings, ...schedule, lastSyncedAt: Date.now(), syncing: false })
        } catch (e) {
          set({ error: friendlyError(e), syncing: false })
        }
      },
    }),
    {
      name: 'scouting-event-store',
      // syncing/error son transitorios: si se persistiera syncing:true (app
      // cerrada a mitad de un fetch), los botones quedarían bloqueados para siempre.
      partialize: ({ syncing: _s, error: _e, ...rest }) => rest,
    },
  ),
)
