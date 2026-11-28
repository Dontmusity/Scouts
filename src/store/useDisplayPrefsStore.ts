import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Theme = 'dark' | 'light'
export type Accent = 'keet' | 'iris' | 'ambar' | 'jade' | 'magenta'

interface DisplayPrefsState {
  showNicknames: boolean
  theme: Theme
  /** Color de acento por programa — se aplica según el modo activo. */
  accFRC: Accent
  accFTC: Accent
  /** Equipo que usa la app (personalizable en Ajustes). */
  teamName: string
  teamNumber: number
  toggle: () => void
  setTheme: (theme: Theme) => void
  setAccent: (mode: 'FRC' | 'FTC', acc: Accent) => void
  setTeam: (name: string, number: number) => void
}

export const useDisplayPrefsStore = create<DisplayPrefsState>()(
  persist(
    (set) => ({
      showNicknames: false,
      theme: 'dark',
      accFRC: 'keet',
      accFTC: 'iris',
      teamName: 'Tamán Keet',
      teamNumber: 3933,
      toggle: () => set((s) => ({ showNicknames: !s.showNicknames })),
      setTheme: (theme) => set({ theme }),
      setTeam: (teamName, teamNumber) => set({ teamName, teamNumber }),
      setAccent: (mode, acc) => set(mode === 'FRC' ? { accFRC: acc } : { accFTC: acc }),
    }),
    {
      name: 'scouting-display-prefs',
      // v1: identidad visual Tamán Keet — los acentos anteriores pasan a la paleta oficial.
      // v2: "Azul Tec" se reemplaza por "Azul TK" (el azul oficial).
      version: 2,
      migrate: (state, version) => {
        const s = state as DisplayPrefsState & { accFRC: string; accFTC: string }
        if (version < 1) return { ...s, accFRC: 'keet', accFTC: 'iris' }
        const fix = (a: string) => (a === 'tec' ? 'keet' : a) as Accent
        return { ...s, accFRC: fix(s.accFRC), accFTC: fix(s.accFTC) }
      },
    },
  ),
)
