import { useMemo, useRef, useState } from 'react'
import {
  CalendarPlusIcon,
  DownloadSimpleIcon,
  FileCsvIcon,
  FilePdfIcon,
  ImageIcon,
  MagicWandIcon,
  ShareNetworkIcon,
  TrashIcon,
  UploadSimpleIcon,
  UserPlusIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import { useScoutStore } from '../store/useScoutStore'
import { activeEventId, useEventStore } from '../store/useEventStore'
import { useScheduleStore } from '../store/useScheduleStore'
import { useTeam } from '../data/team'
import { useMatchTimes } from '../lib/matchTime'
import {
  downloadBlob,
  generateSchedule,
  openPrint,
  parseSchedule,
  personalIcs,
  personalPng,
  personalRows,
  personalShifts,
  printHtml,
  safeFile,
  sameScout,
  scheduleCsv,
  type Assignment,
} from '../lib/scoutSchedule'
import { Field, inputCls } from './ui'
import { Mascot, Sparkle } from './brand'
import { NextHero, gotoScout } from './NextHero'
import { useNow } from '../lib/useNow'

const hm = (ms: number | null) => (ms ? new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—')
const btn = 'flex min-h-11 items-center gap-1.5 rounded-[10px] border border-n33 px-3.5 text-sm font-semibold hover:bg-n215 disabled:opacity-40'

export function ScoutScheduleTab() {
  const mode = useScoutStore((s) => s.config.mode)
  const { matches, rankings } = useEventStore()
  const activeId = useEventStore((s) => activeEventId(s, mode))
  const { scouts, settings, schedule, myId, addScout, updateScout, removeScout, setSettings, setSchedule, setMyId } = useScheduleStore()
  const team = useTeam()
  const timeOf = useMatchTimes()
  const [newId, setNewId] = useState('')
  const [adminOpen, setAdminOpen] = useState(!schedule)
  const [msg, setMsg] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const eventId = activeId || 'evento'

  const pending = matches.filter((m) => m.redScore === null && m.blueScore === null)
  const active = scouts.filter((s) => s.available)

  function generate(onlyPending: boolean) {
    const s = generateSchedule({
      matches: onlyPending ? pending : matches,
      rankings,
      scouts,
      settings,
      us: team.number,
      eventId,
      timeOf: (n) => timeOf(n)?.time ?? null,
    })
    setSchedule(s)
    setMsg(`✓ Horario generado: ${new Set(s.assignments.map((a) => a.matchNumber)).size} partidos para ${active.length} scouts.`)
  }

  async function handleImport(file: File) {
    try {
      const s = parseSchedule(JSON.parse(await file.text()))
      setSchedule(s)
      setMsg(`✓ Horario importado (${s.eventId}, generado ${new Date(s.generatedAt).toLocaleString()}).`)
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'Archivo inválido'}`)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  // Personas que aparecen en el horario o en la lista del admin, para el "Soy…".
  const people = useMemo(() => {
    const ids = [...(schedule?.scouts ?? []), ...scouts].map((s) => s.id)
    return ids.filter((id, i) => ids.findIndex((x) => sameScout(x, id)) === i).sort((a, b) => a.localeCompare(b))
  }, [schedule, scouts])

  const load = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of schedule?.assignments ?? []) if (a.scoutId) m.set(a.scoutId, (m.get(a.scoutId) ?? 0) + 1)
    return m
  }, [schedule])

  const byMatch = useMemo(() => {
    const m = new Map<number, Assignment[]>()
    for (const a of schedule?.assignments ?? []) m.set(a.matchNumber, [...(m.get(a.matchNumber) ?? []), a])
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [schedule])

  const shifts = schedule && myId ? personalShifts(schedule, myId) : []
  // Horario general: los partidos ya jugados se esconden hasta pedirlos.
  const [showPlayed, setShowPlayed] = useState(false)
  const playedSet = useMemo(
    () => new Set(matches.filter((m) => m.redScore !== null || m.blueScore !== null).map((m) => m.matchNumber)),
    [matches],
  )
  const subtitle = schedule ? `${schedule.eventId.toUpperCase()} · ${team.name} ${team.number}` : ''
  const unassigned = schedule?.assignments.filter((a) => !a.scoutId).length ?? 0
  const now = useNow()
  // Un solo turno "AHORA": el primero que ya empezó (15 min antes) y no ha terminado (10 min después).
  // El que viene después lleva "SIGUE". Antes las ventanas se traslapaban y salían dos AHORA.
  const currentIdx = shifts.findIndex((s) => !!s.start && !!s.end && now >= s.start - 15 * 60e3 && now <= s.end + 10 * 60e3)
  const nextIdx = shifts.findIndex((s, i) => i !== currentIdx && !!s.start && s.start > now && (currentIdx === -1 || i > currentIdx))
  const [showPast, setShowPast] = useState(false)
  // Mi siguiente robot: el primero de mis partidos que todavía no se juega.
  const nextRow = shifts
    .flatMap((s) => s.rows)
    .find((r) => !playedSet.has(r.matchNumber) && (r.time === null || r.time > now - 4 * 60e3))

  const personal = {
    pdf: () =>
      openPrint(printHtml(`Horario de ${myId}`, subtitle, personalRows(shifts), ['Partido', 'Hora', 'Equipo', 'Alianza'])),
    ics: () =>
      downloadBlob(
        `horario-${safeFile(myId)}.ics`,
        new Blob([personalIcs(myId, shifts, schedule!.eventId, mode === 'FRC' ? 8 : 6)], { type: 'text/calendar' }),
      ),
    png: async () => downloadBlob(`horario-${safeFile(myId)}.png`, await personalPng(myId, subtitle, shifts)),
    csv: () =>
      downloadBlob(`horario-${safeFile(myId)}.csv`, new Blob([scheduleCsv(shifts.flatMap((s) => s.rows))], { type: 'text/csv' })),
  }
  const general = {
    csv: () => downloadBlob(`horario-general-${safeFile(schedule!.eventId)}.csv`, new Blob([scheduleCsv(schedule!.assignments)], { type: 'text/csv' })),
    pdf: () =>
      openPrint(
        printHtml(
          'Horario general de scouting',
          subtitle,
          [
            {
              heading: '',
              rows: byMatch.map(([n, rows]) => [
                `P${n}`,
                hm(rows[0]?.time ?? null),
                ...['red', 'blue'].flatMap((al) =>
                  rows
                    .filter((r) => r.alliance === al)
                    .sort((a, b) => a.station - b.station)
                    .map((r) => `${r.teamNumber} · ${r.scoutId ?? '—'}`),
                ),
              ]),
            },
          ],
          ['Partido', 'Hora', ...(mode === 'FRC' ? ['Roja 1', 'Roja 2', 'Roja 3', 'Azul 1', 'Azul 2', 'Azul 3'] : ['Roja 1', 'Roja 2', 'Azul 1', 'Azul 2'])],
        ),
      ),
    share: () =>
      downloadBlob(`horario-${safeFile(schedule!.eventId)}.json`, new Blob([JSON.stringify(schedule)], { type: 'application/json' })),
  }

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-5 p-4 text-left sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1>Horario de scouting</h1>
        {schedule && <span className="text-sm text-n75">Generado {new Date(schedule.generatedAt).toLocaleString()}</span>}
      </div>

      {msg && <p className="text-sm font-bold text-n75">{msg}</p>}

      {/* ───────── Mi horario ───────── */}
      <section className="flex flex-col gap-3.5 rounded-[18px] bg-n215 p-[18px]">
        <h2>Mi horario</h2>
        {!schedule ? (
          <div className="flex items-center gap-4">
          <Mascot kind="telescope" size={84} className="text-acc-t opacity-80" />
          <p className="text-sm text-n75">
            Todavía no hay horario. El admin lo genera abajo y lo comparte como archivo; aquí lo importas con "Importar horario".
          </p>
          </div>
        ) : (
          <>
            <Field label="Soy (mi ID = el nombre que pongo como Scout)">
              <select className={inputCls} value={myId} onChange={(e) => setMyId(e.target.value)}>
                <option value="">— Elige tu ID —</option>
                {people.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            {myId &&
              (shifts.length === 0 ? (
                <p className="text-sm text-n75">No tienes turnos en este horario.</p>
              ) : (
                <>
                  {nextRow && (
                    <NextHero
                      label="Tu siguiente"
                      matchNumber={nextRow.matchNumber}
                      time={nextRow.time}
                      now={now}
                      team={nextRow.teamNumber}
                      alliance={nextRow.alliance}
                      station={nextRow.station}
                      highlight={nextRow.teamNumber === team.number}
                      actionLabel="Escutear"
                      onAction={() => gotoScout(nextRow.matchNumber, nextRow.teamNumber)}
                    />
                  )}
                  {(() => {
                    const pastCount = shifts.filter((s) => !!s.end && now > s.end + 10 * 60e3).length
                    return pastCount > 0 && !showPast ? (
                      <button className={`${btn} w-fit`} onClick={() => setShowPast(true)}>
                        Mostrar turnos terminados ({pastCount})
                      </button>
                    ) : null
                  })()}
                  <div className="flex flex-col gap-3">
                    {shifts.map((s, i) => {
                      const current = i === currentIdx
                      const upNext = i === nextIdx
                      const past = !!s.end && now > s.end + 10 * 60e3
                      if (past && !showPast) return null
                      return (
                        <div key={s.block} className={`flex flex-col gap-1.5 rounded-[14px] p-3 ${current ? 'bg-n27 outline outline-2 outline-acc' : 'bg-n27'} ${past ? 'bg-n165' : ''}`}>
                          <span className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
                            Turno {i + 1} · <span className="font-mono tabular-nums">{hm(s.start)}–{hm(s.end)}</span>
                            {current && <span className="tk-label rounded-[10px] bg-acc px-2 py-0.5 text-xs text-on-acc">Ahora</span>}
                            {upNext && <span className="tk-label rounded-[10px] border border-acc px-2 py-0.5 text-xs text-acc-t">Sigue</span>}
                            {past && <span className="text-xs font-semibold text-n75">Terminado</span>}
                          </span>
                          {s.rows.map((r) => (
                            <div key={r.matchNumber} className="grid grid-cols-[48px_84px_64px_minmax(0,1fr)] items-center gap-2 text-[15px]">
                              <span className="font-mono font-bold">P{r.matchNumber}</span>
                              <span className="font-mono text-sm">{hm(r.time)}</span>
                              <span className="font-mono font-bold">{r.teamNumber}</span>
                              <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-bold ${r.alliance === 'red' ? 'bg-bad-t' : 'bg-blu-t'}`}>
                                {r.alliance === 'red' ? 'Roja' : 'Azul'} {r.station}
                              </span>
                            </div>
                          ))}
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button className={btn} onClick={personal.pdf}>
                      <FilePdfIcon size={18} /> PDF
                    </button>
                    <button className={btn} onClick={personal.ics}>
                      <CalendarPlusIcon size={18} /> Calendario
                    </button>
                    <button className={btn} onClick={personal.png}>
                      <ImageIcon size={18} /> Imagen
                    </button>
                    <button className={btn} onClick={personal.csv}>
                      <FileCsvIcon size={18} /> CSV
                    </button>
                  </div>
                </>
              ))}
          </>
        )}
        <div>
          <button className={btn} onClick={() => fileRef.current?.click()}>
            <UploadSimpleIcon size={18} /> Importar horario
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleImport(e.target.files[0])}
          />
        </div>
      </section>

      {/* ───────── Admin ───────── */}
      <section className="flex flex-col gap-3.5 rounded-[18px] bg-n215 p-[18px]">
        <button className="flex items-center justify-between text-left text-lg font-bold" onClick={() => setAdminOpen((v) => !v)}>
          Armar horario (admin)
          <span className="text-sm text-n75">{adminOpen ? 'Ocultar' : 'Mostrar'}</span>
        </button>
        {adminOpen && (
          <>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                addScout(newId)
                setNewId('')
              }}
            >
              <input className={inputCls} placeholder="ID del scout (igual que en el CSV)" value={newId} onChange={(e) => setNewId(e.target.value)} />
              <button className="flex min-w-[52px] items-center justify-center rounded-xl bg-acc px-3 text-on-acc" aria-label="Agregar scout">
                <UserPlusIcon size={22} weight="bold" />
              </button>
            </form>
            <p className="text-xs text-n75">
              <Sparkle size={14} filled className="mr-1 inline align-[-2px] text-acc-t" />
              Comprometido = quiere hacer scouting de verdad: recibe más turnos (pesa doble) y los equipos más importantes (los fuertes y nuestros
              próximos aliados/rivales). Desmarca "Disponible" si alguien no vino.
            </p>
            {scouts.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {scouts.map((s) => (
                  <div key={s.id} className={`flex items-center gap-2 rounded-xl bg-n27 py-1.5 pl-3 pr-1.5 ${s.available ? '' : 'opacity-50'}`}>
                    <span className="min-w-0 flex-1 truncate font-semibold">{s.id}</span>
                    {load.has(s.id) && <span className="text-xs text-n75">{load.get(s.id)} partidos</span>}
                    <label className="flex items-center gap-1 text-xs text-n75">
                      <input type="checkbox" checked={s.available} onChange={(e) => updateScout(s.id, { available: e.target.checked })} />
                      Disponible
                    </label>
                    <button
                      aria-label="Comprometido" title="Comprometido: más turnos y equipos importantes"
                      aria-pressed={s.starred}
                      className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${s.starred ? 'text-acc-t' : 'text-n75'}`}
                      onClick={() => updateScout(s.id, { starred: !s.starred })}
                    >
                      <Sparkle size={24} filled={s.starred} />
                    </button>
                    <button aria-label="Quitar" className="flex h-10 w-10 items-center justify-center rounded-[10px] text-n75" onClick={() => removeScout(s.id)}>
                      <TrashIcon size={20} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Field label="Partidos por turno">
                <input
                  className={inputCls}
                  type="number"
                  min={1}
                  value={settings.blockSize}
                  onChange={(e) => setSettings({ blockSize: Math.max(1, Number(e.target.value) || 1) })}
                />
              </Field>
              <Field label="Turnos seguidos máx. (comprometidos)">
                <input
                  className={inputCls}
                  type="number"
                  min={1}
                  value={settings.starredMaxConsecutive}
                  onChange={(e) => setSettings({ starredMaxConsecutive: Math.max(1, Number(e.target.value) || 1) })}
                />
              </Field>
            </div>
            <p className="text-xs text-n75">Los demás descansan un turno después de cada turno, siempre que alcance la gente.</p>
            {matches.length === 0 ? (
              <p className="flex items-start gap-2.5 rounded-xl bg-warn-t p-3 text-sm">
                <WarningIcon size={18} weight="duotone" className="mt-0.5 shrink-0 text-warn" />
                Primero sincroniza el evento en Eventos: el horario se arma con el cronograma oficial.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  className="flex min-h-14 flex-[1_1_200px] items-center justify-center gap-2 rounded-[14px] bg-acc px-4 font-extrabold text-on-acc disabled:opacity-40"
                  disabled={active.length === 0}
                  onClick={() => generate(false)}
                >
                  <MagicWandIcon size={22} weight="bold" /> Generar ({matches.length} partidos)
                </button>
                {pending.length > 0 && pending.length < matches.length && (
                  <button className="min-h-14 flex-[1_1_200px] rounded-[14px] bg-n27 px-4 font-bold" disabled={active.length === 0} onClick={() => generate(true)}>
                    Solo pendientes ({pending.length})
                  </button>
                )}
              </div>
            )}
            {schedule && (
              <button className={`${btn} w-fit`} onClick={general.share}>
                <ShareNetworkIcon size={18} /> Compartir horario (archivo para los scouts)
              </button>
            )}
          </>
        )}
      </section>

      {/* ───────── General ───────── */}
      {schedule && (
        <section className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>Horario general</h2>
            <div className="flex gap-1.5">
              <button className={btn} onClick={general.pdf}>
                <FilePdfIcon size={18} /> PDF
              </button>
              <button className={btn} onClick={general.csv}>
                <DownloadSimpleIcon size={18} /> CSV
              </button>
            </div>
          </div>
          {unassigned > 0 && (
            <p className="flex items-start gap-2.5 rounded-xl bg-warn-t p-3 text-sm">
              <WarningIcon size={18} weight="duotone" className="mt-0.5 shrink-0 text-warn" />
              {unassigned} posiciones quedaron sin scout: no alcanza la gente disponible para cubrir todos los robots. Se cubren primero los
              equipos más importantes.
            </p>
          )}
          {!showPlayed && byMatch.some(([n]) => playedSet.has(n)) && (
            <button className={`${btn} w-fit`} onClick={() => setShowPlayed(true)}>
              Mostrar jugados ({byMatch.filter(([n]) => playedSet.has(n)).length})
            </button>
          )}
          <div className="flex flex-col gap-1.5">
            {byMatch.filter(([n]) => showPlayed || !playedSet.has(n)).map(([n, rows]) => (
              <div key={n} className="grid grid-cols-[44px_76px_minmax(0,1fr)] items-start gap-2.5 rounded-xl bg-n215 px-3 py-2.5">
                <span className="font-mono font-bold">P{n}</span>
                <span className="font-mono text-sm">{hm(rows[0]?.time ?? null)}</span>
                <div className="flex flex-wrap gap-1.5">
                  {rows
                    .slice()
                    .sort((a, b) => a.alliance.localeCompare(b.alliance) * -1 || a.station - b.station)
                    .map((r) => {
                      const me = !!myId && !!r.scoutId && sameScout(r.scoutId, myId)
                      return (
                        <span
                          key={`${r.alliance}${r.station}`}
                          className={`rounded-[10px] border-2 px-2 py-1 text-sm ${r.alliance === 'red' ? 'border-bad/70 bg-bad-t' : 'border-blu/70 bg-blu-t'} ${me ? 'outline-dashed outline-2 outline-offset-1 outline-acc' : ''}`}
                        >
                          <b className={`rounded-md px-0.5 font-mono tabular-nums ${r.teamNumber === team.number ? 'ring-2 ring-acc' : ''}`}>{r.teamNumber}</b> · {r.scoutId ?? <i className="text-n75">sin scout</i>}
                        </span>
                      )
                    })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
