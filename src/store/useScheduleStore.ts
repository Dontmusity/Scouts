import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { sameScout, type Scout, type ScheduleSettings, type ScoutSchedule } from '../lib/scoutSchedule'

interface ScheduleState {
  /** Lista de personas que arma el admin. */
  scouts: Scout[]
  settings: ScheduleSettings
  /** Último horario generado aquí o importado del admin. */
  schedule: ScoutSchedule | null
  /** "Soy…": el ID (scoutName) de quien usa este dispositivo. */
  myId: string
  addScout: (id: string) => void
  updateScout: (id: string, patch: Partial<Scout>) => void
  removeScout: (id: string) => void
  setSettings: (patch: Partial<ScheduleSettings>) => void
  setSchedule: (schedule: ScoutSchedule | null) => void
  setMyId: (id: string) => void
}

export const useScheduleStore = create<ScheduleState>()(
  persist(
    (set, get) => ({
      scouts: [],
      settings: { blockSize: 6, starredMaxConsecutive: 2 },
      schedule: null,
      myId: '',
      addScout: (id) => {
        const clean = id.trim()
        if (!clean || get().scouts.some((s) => sameScout(s.id, clean))) return
        set({ scouts: [...get().scouts, { id: clean, starred: false, available: true }] })
      },
      updateScout: (id, patch) => set({ scouts: get().scouts.map((s) => (s.id === id ? { ...s, ...patch } : s)) }),
      removeScout: (id) => set({ scouts: get().scouts.filter((s) => s.id !== id) }),
      setSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
      setSchedule: (schedule) => set({ schedule }),
      setMyId: (myId) => set({ myId }),
    }),
    { name: 'scouting-schedule-store' },
  ),
)
