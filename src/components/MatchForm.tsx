import { useEffect, useState } from 'react'
import { useScoutStore } from '../store/useScoutStore'
import { useEventStore } from '../store/useEventStore'
import { useScheduleStore } from '../store/useScheduleStore'
import { sameScout } from '../lib/scoutSchedule'
import {
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  ClockCounterClockwiseIcon,
  FloppyDiskIcon,
  InfoIcon,
  LinkIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import { useTeam, mayaGlyphs, BRAND } from '../data/team'
import { logoNeon, logoStar } from './brand'
import { FieldRenderer, fieldHint, isWideField } from './FieldRenderer'
import { MatchTimer, type TimerStatus } from './MatchTimer'
import { TeamPicker } from './TeamPicker'
import { QrCode } from './QrCode'
import { compressMatch } from '../lib/qr'
import { findMatchAutofill } from '../lib/matchLookup'
import { matchTimeLabel, useMatchTimes } from '../lib/matchTime'
import type { GameField } from '../types/gameConfig'
import type { MatchEntry } from '../lib/db'

const phaseLabel: Record<GameField['phase'], string> = {
  prematch: 'Inicio',
  auto: 'Autónomo',
  teleop: 'TeleOp',
  endgame: 'Endgame',
  pit: 'Pit',
  subjective: 'Subjetivo',
}
/** Etiquetas cortas para que las 5 fases quepan a 390 px sin scroll. */
const phaseShort: Partial<Record<GameField['phase'], string>> = {
  prematch: 'Inicio',
  auto: 'Auto',
  teleop: 'Tele',
  endgame: 'Final',
  subjective: 'Notas',
}

type Draft = { matchNumber: string; teamNumber: string; values: Record<string, number | boolean | string>; phaseIdx: number }
const draftKey = (gameId: string) => `scouting-draft-${gameId}`

/** Borrador del partido en curso: sobrevive a cambiar de pestaña y a recargar la app. */
function readDraft(gameId: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(gameId)) ?? 'null') as Draft | null
    return d && typeof d === 'object' && d.values && typeof d.values === 'object' ? d : null
  } catch {
    return null
  }
}

export function MatchForm() {
  const { config, matches, addMatch } = useScoutStore()
  const [draft] = useState(() => readDraft(config.gameId))
  const [matchNumber, setMatchNumber] = useState(draft?.matchNumber ?? '')
  const [teamNumber, setTeamNumber] = useState(draft?.teamNumber ?? '')
  // Aviso "Borrador recuperado" solo si el borrador traía algo capturado.
  const [restored, setRestored] = useState(
    !!draft && (!!draft.matchNumber || !!draft.teamNumber || Object.keys(draft.values).length > 0),
  )
  // Si el dispositivo ya eligió su ID en Horario, ese es el nombre de Scout (columna scoutName del CSV).
  const [scoutName, setScoutName] = useState(() => useScheduleStore.getState().myId)
  const schedule = useScheduleStore((s) => s.schedule)
  const myId = useScheduleStore((s) => s.myId)
  const [values, setValues] = useState<Record<string, number | boolean | string>>(draft?.values ?? {})
  const [savedMatch, setSavedMatch] = useState<MatchEntry | null>(null)
  const [saving, setSaving] = useState(false)
  const [autofilled, setAutofilled] = useState(false)
  const eventMatches = useEventStore((s) => s.matches)
  const eventTeams = useEventStore((s) => s.teams)
  const [phaseIdx, setPhaseIdx] = useState(draft?.phaseIdx ?? 0)
  const [timer, setTimer] = useState<TimerStatus | null>(null)

  // Desde "Tu siguiente → Escutear" en Horario: llena partido y equipo.
  useEffect(() => {
    const fill = (e: Event) => {
      const d = (e as CustomEvent<{ matchNumber: number; teamNumber?: number }>).detail
      setMatchNumber(String(d.matchNumber))
      if (d.teamNumber) setTeamNumber(String(d.teamNumber))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('tk:goto-scout', fill)
    return () => window.removeEventListener('tk:goto-scout', fill)
  }, [])
  const [confirming, setConfirming] = useState(false)

  // Guarda el borrador en cada cambio (es pequeño; localStorage es síncrono y barato).
  useEffect(() => {
    try {
      const empty = !matchNumber && !teamNumber && Object.keys(values).length === 0
      if (empty) localStorage.removeItem(draftKey(config.gameId))
      else localStorage.setItem(draftKey(config.gameId), JSON.stringify({ matchNumber, teamNumber, values, phaseIdx } satisfies Draft))
    } catch {
      /* sin almacenamiento disponible: el formulario sigue funcionando */
    }
  }, [matchNumber, teamNumber, values, phaseIdx, config.gameId])
  const team = useTeam()
  const timeOf = useMatchTimes()

  // 'pit' vive en su propia pestaña (un reporte por equipo por temporada, no
  // por partido) — no debe aparecer también aquí en el formulario de partido.
  const phases = Array.from(new Set(config.fields.map((f) => f.phase))).filter((p) => p !== 'pit')

  // Autocompleta aliados y puntaje desde el cronograma oficial sincronizado
  // (TBA/FTCScout), en cuanto # Partido + # Equipo coinciden con un partido
  // real — nunca pisa un valor que el scout ya haya escrito a mano.
  useEffect(() => {
    const result = findMatchAutofill(eventMatches, matchNumber, teamNumber)
    if (!result) {
      setAutofilled(false)
      return
    }
    const allyIds = config.fields.filter((f) => f.type === 'number' && f.autofill === 'ally').map((f) => f.id)
    const scoreIds = config.fields.filter((f) => f.type === 'number' && f.autofill === 'score').map((f) => f.id)
    const opponentScoreIds = config.fields
      .filter((f) => f.type === 'number' && f.autofill === 'opponentScore')
      .map((f) => f.id)
    const breakdownOwnFields = config.fields.filter((f) => f.autofill === 'breakdownOwn' && f.breakdownKey)
    const breakdownOpponentFields = config.fields.filter((f) => f.autofill === 'breakdownOpponent' && f.breakdownKey)

    setValues((prev) => {
      const next = { ...prev }
      let changed = false
      allyIds.forEach((id, i) => {
        if (next[id] === undefined && result.allies[i] !== undefined) {
          next[id] = result.allies[i]
          changed = true
        }
      })
      if (result.score !== null) {
        scoreIds.forEach((id) => {
          if (next[id] === undefined) {
            next[id] = result.score as number
            changed = true
          }
        })
      }
      if (result.opponentScore !== null) {
        opponentScoreIds.forEach((id) => {
          if (next[id] === undefined) {
            next[id] = result.opponentScore as number
            changed = true
          }
        })
      }
      // Un valor puntual del desglose oficial (auto/teleop/penalizaciones…), ver GameField.breakdownKey.
      breakdownOwnFields.forEach((f) => {
        const v = result.breakdown?.[f.breakdownKey as string]
        if (next[f.id] === undefined && v !== undefined) {
          next[f.id] = v
          changed = true
        }
      })
      breakdownOpponentFields.forEach((f) => {
        const v = result.opponentBreakdown?.[f.breakdownKey as string]
        if (next[f.id] === undefined && v !== undefined) {
          next[f.id] = v
          changed = true
        }
      })
      if (changed) setAutofilled(true)
      return changed ? next : prev
    })
  }, [matchNumber, teamNumber, eventMatches, config.fields])

  async function handleSave() {
    // guarda contra doble-tap: dos clics rápidos guardaban el partido dos veces
    if (saving || !matchNumber.trim() || !teamNumber.trim()) return
    // Sin backend en vivo no podemos bloquear un duplicado, solo avisar antes de guardarlo.
    const dup = matches.find(
      (m) => m.matchNumber === matchNumber.trim() && m.teamNumber === teamNumber.trim(),
    )
    if (dup) {
      const who = dup.scoutName ? `el scout "${dup.scoutName}"` : 'otro scout'
      const proceed = window.confirm(
        `Ya existe un registro del Partido ${dup.matchNumber} · Equipo ${dup.teamNumber} (cargado por ${who}). ¿Guardar de todas formas?`,
      )
      if (!proceed) return
    }
    setSaving(true)
    const entry: MatchEntry = {
      id: crypto.randomUUID(),
      gameId: config.gameId,
      // trim: "254 " y "254" serían dos equipos distintos en el dashboard
      matchNumber: matchNumber.trim(),
      teamNumber: teamNumber.trim(),
      scoutName: scoutName.trim(),
      createdAt: Date.now(),
      values,
    }
    await addMatch(entry)
    // Confirmación: el botón pasa a verde "Guardado" 600 ms (verde = ya está guardado) y luego la pantalla de éxito.
    setConfirming(true)
    await new Promise((r) => setTimeout(r, 600))
    setConfirming(false)
    setValues({})
    setMatchNumber('')
    setTeamNumber('')
    setSavedMatch(entry)
    setPhaseIdx(0)
    setRestored(false)
    setSaving(false)
  }

  const phase = phases[phaseIdx] ?? phases[0]
  const m = matchNumber.trim()
  const t = teamNumber.trim()
  const nameOf = (n: number) => eventTeams.find((x) => x.teamNumber === n)?.name ?? ''
  const round = m ? eventMatches.find((x) => String(x.matchNumber) === m) : undefined
  const side = round && t ? (round.red.map(String).includes(t) ? 'red' : round.blue.map(String).includes(t) ? 'blue' : null) : null
  const savedHere = new Set(matches.filter((x) => x.matchNumber === m).map((x) => x.teamNumber))
  const isDup = !!m && !!t && matches.some((x) => x.matchNumber === m && x.teamNumber === t)
  const phaseDone = (p: GameField['phase']) =>
    config.fields.some((f) => f.phase === p && values[f.id] !== undefined && values[f.id] !== '' && values[f.id] !== 0 && values[f.id] !== false)

  // Estado bajo los campos de arriba (info / verde / advertencia) + chip de alianza
  let status: { text: string; tone: 'info' | 'ok' | 'warn' }
  if (!t) status = { text: 'Escribe el número de equipo; te sugerimos los del evento.', tone: 'info' }
  else if (eventMatches.length === 0)
    status = { text: 'Sin cronograma sincronizado — sincroniza el evento en Eventos para autocompletar aliados y puntaje.', tone: 'info' }
  else if (!round) status = { text: `El partido ${m || '—'} no está en el cronograma. Puedes guardar igual.`, tone: 'warn' }
  else if (side) status = { text: autofilled ? 'Aliados y puntaje autocompletados desde el partido oficial.' : 'Equipo encontrado en el cronograma oficial.', tone: 'ok' }
  else status = { text: `El equipo ${t} no juega en el partido ${m}. Revisa el número.`, tone: 'warn' }
  const StatusIcon = status.tone === 'ok' ? LinkIcon : status.tone === 'warn' ? WarningIcon : InfoIcon
  const mates = round && side ? round[side].filter((n) => String(n) !== t) : []
  const when = m ? matchTimeLabel(timeOf(m)) : ''

  // Horario de scouting: qué robot le toca a este scout (en este partido, o el siguiente pendiente).
  const me = scoutName.trim() || myId
  const myRows = schedule && me ? schedule.assignments.filter((a) => a.scoutId && sameScout(a.scoutId, me)) : []
  const myTurn = m
    ? myRows.find((a) => String(a.matchNumber) === m)
    : myRows
        .slice()
        .sort((a, b) => a.matchNumber - b.matchNumber)
        .find((a) => !matches.some((x) => x.matchNumber === String(a.matchNumber) && x.teamNumber === String(a.teamNumber)))

  // Resumen (compu): valores de los campos numéricos + puntos estimados si el config trae "points"
  const summaryFields = config.fields.filter(
    (f) => f.phase !== 'pit' && ['counter', 'toggle', 'rating', 'dropdown'].includes(f.type),
  )
  const hasPoints = config.fields.some((f) => f.points !== undefined)
  const livePts = config.fields.reduce((sum, f) => {
    const v = values[f.id]
    if (f.points === undefined) return sum
    if (f.type === 'toggle') return sum + (v === true ? f.points : 0)
    return sum + (typeof v === 'number' ? v * f.points : 0)
  }, 0)
  const fmt = (f: GameField) => {
    const v = values[f.id]
    if (f.type === 'toggle') return v ? 'Sí' : 'No'
    if (f.type === 'rating') return typeof v === 'number' && v > 0 ? `${v}/${f.max ?? 5}` : '—'
    if (f.type === 'dropdown') return typeof v === 'string' && v ? v : '—'
    return typeof v === 'number' ? String(v) : '0'
  }

  // Qué falta para poder guardar (se dice en el botón en vez de solo atenuarlo)
  const missing = !m ? 'Falta # partido' : !t ? 'Falta # equipo' : null
  const station = round && side ? round[side].findIndex((n) => String(n) === t) + 1 : 0
  const allianceText = side ? `${side === 'red' ? 'Roja' : 'Azul'}${station ? ` ${station}` : ''}` : null

  const saveButton = (wide: boolean) => (
    <button
      className={`flex h-14 items-center justify-center gap-2 rounded-[14px] px-4 font-extrabold transition-colors duration-150 ${wide ? 'w-full' : 'flex-1'} ${
        confirming ? 'bg-grn text-on-grn' : missing ? 'bg-n27 text-n75' : 'bg-acc text-on-acc'
      }`}
      disabled={saving || !!missing || confirming}
      onClick={handleSave}
    >
      {confirming ? <CheckIcon size={22} weight="bold" /> : <FloppyDiskIcon size={22} weight="bold" />}
      <span className="truncate">{confirming ? 'Guardado' : missing ?? 'Guardar partido'}</span>
    </button>
  )
  const dupWarning = isDup && (
    <div className="flex items-center gap-2.5 rounded-[14px] bg-bad-t px-3.5 py-3 text-sm">
      <WarningIcon size={20} weight="duotone" className="shrink-0" />
      Ya guardaste el partido {m} del equipo {t}. Si guardas otra vez quedará duplicado.
    </div>
  )
  const isTK = team.number === BRAND.number
  const doubleRule = (h: string) => (
    <span aria-hidden className={`relative z-10 flex ${h} shrink-0 gap-[3px]`}>
      <span className="w-[2px] bg-white/80" />
      <span className="w-[2px] bg-white/80" />
    </span>
  )
  // Siguiente partido desde la pantalla Guardado: si el horario dice qué robot me toca, también llena el equipo.
  const nextNum = savedMatch && /^\d+$/.test(savedMatch.matchNumber) ? Number(savedMatch.matchNumber) + 1 : null
  const nextTurn = nextNum !== null ? myRows.find((a) => a.matchNumber === nextNum) : undefined

  return (
    <div className="mx-auto grid max-w-[1240px] items-start gap-6 px-4 pb-40 text-left sm:p-6 sm:pb-28 desk:grid-cols-[minmax(0,1fr)_320px] desk:pb-8">
      <div className="flex min-w-0 flex-col gap-4">
        {/* Teléfono: marcador fijo del partido (es la banda de marca a 56 px): logo · doble línea · P# · equipo · alianza · reloj */}
        <div
          data-chrome
          className="tk-space sticky top-0 z-20 -mx-4 flex h-14 items-center gap-2.5 overflow-hidden bg-brand px-4 sm:hidden"
        >
          {isTK && <img src={logoStar} alt="" className="relative z-10 h-7 w-7 shrink-0 object-contain" />}
          {isTK && doubleRule('h-7')}
          {side && <span aria-hidden className={`relative z-10 h-8 w-1 shrink-0 rounded-full ${side === 'red' ? 'bg-bad' : 'bg-blu'}`} />}
          <span className="relative z-10 min-w-0 flex-1 truncate font-mono text-[17px] font-bold tabular-nums">
            {m || t ? (
              <>
                P{m || '—'} · {t || 'elige equipo'}
                {allianceText && <span className="text-n75"> · {allianceText}</span>}
              </>
            ) : (
              <span className="text-n75">Elige partido y equipo</span>
            )}
          </span>
          <span className="relative z-10 flex shrink-0 flex-col items-end leading-tight">
            {timer?.running ? (
              <>
                <span className="font-mono text-[17px] font-bold tabular-nums">{timer.clock}</span>
                <span className="text-xs text-n75">{timer.label}</span>
              </>
            ) : (
              <span className="text-xs font-semibold text-n75">
                {phaseShort[phase] ?? phaseLabel[phase]} · {phaseIdx + 1}/{phases.length}
              </span>
            )}
          </span>
        </div>

        {/* iPad y compu: banda grande de marca (composición del banner del manual) */}
        <div data-chrome className="tk-space relative hidden min-h-[84px] items-center gap-3.5 overflow-hidden rounded-[18px] bg-brand px-[18px] py-3.5 sm:flex">
          {isTK && <img src={logoStar} alt="" className="relative z-10 h-12 w-12 shrink-0 object-contain" />}
          {isTK && doubleRule('h-12')}
          <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="tk-label text-xs text-n75">{team.name}</span>
            <span className="tk-display truncate text-[28px] font-bold leading-tight">
              {config.gameName}
              {m ? ` · Partido ${m}` : ''}
            </span>
            {when && <span className="font-mono text-sm font-bold text-n75">{when}</span>}
          </div>
          <span className="tk-maya relative z-10 text-[26px] tracking-[4px]" aria-hidden>
            {mayaGlyphs(team.number).join('')}
          </span>
          <span aria-hidden className="tk-outline pointer-events-none absolute -bottom-6 -right-2 text-[128px] text-n33">
            {team.number}
          </span>
        </div>

        <h1 className="sr-only">Captura de partido</h1>
        <div className="hidden flex-wrap items-baseline justify-between gap-3 sm:flex">
          <span className="tk-display text-[32px] font-bold leading-tight" aria-hidden>Captura de partido</span>
          <span className="hidden text-sm text-n75 sm:inline">
            Fase {phaseIdx + 1} de {phases.length}
          </span>
        </div>

        {restored && (
          <div className="flex items-center gap-2.5 rounded-[14px] border border-acc/40 bg-acc/10 px-3.5 py-2.5 text-sm">
            <ClockCounterClockwiseIcon size={20} weight="duotone" className="shrink-0 text-acc-t" />
            <span className="flex-1">
              Borrador recuperado{m ? ` · P${m}` : ''}
              {t ? ` · ${t}` : ''}. Sigue donde te quedaste.
            </span>
            <button className="min-h-11 rounded-[10px] px-2 text-sm font-semibold text-n75" onClick={() => setRestored(false)}>
              Ok
            </button>
          </div>
        )}

        {/* Lo personal primero: el robot que te toca según el horario, a un toque */}
        {myTurn && !(String(myTurn.matchNumber) === m && String(myTurn.teamNumber) === t) && (
          <button
            className={`flex min-h-14 items-center gap-3 rounded-[14px] border-l-4 bg-n215 px-3.5 py-2.5 text-left ${myTurn.alliance === 'red' ? 'border-bad' : 'border-blu'}`}
            onClick={() => {
              setMatchNumber(String(myTurn.matchNumber))
              setTeamNumber(String(myTurn.teamNumber))
            }}
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="tk-label text-xs text-acc-t">Te toca</span>
              <span className="font-mono text-[22px] font-bold tabular-nums">
                P{myTurn.matchNumber} · {myTurn.teamNumber}
                <span className="text-base text-n75">
                  {' '}
                  · {myTurn.alliance === 'red' ? 'Roja' : 'Azul'} {myTurn.station}
                </span>
              </span>
            </span>
            <span className="shrink-0 text-sm font-bold text-acc-t">Llenar</span>
          </button>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-2">
          {(
            [
              ['# Partido', matchNumber, setMatchNumber],
              ['# Equipo', teamNumber, setTeamNumber],
            ] as const
          ).map(([label, value, set]) => (
            <label key={label} className="flex min-w-0 flex-col gap-1.5 text-xs font-semibold text-n75">
              {label}
              <input
                className="h-16 w-full min-w-0 rounded-[14px] border border-n33 bg-n215 px-3 font-mono text-[26px] font-bold text-fg tabular-nums focus:outline-2 focus:outline-offset-1 focus:outline-acc"
                inputMode="numeric"
                value={value}
                onChange={(e) => set(e.target.value)}
              />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-n75">
          Scout
          <input
            className="h-11 min-w-0 flex-1 rounded-[10px] border border-n33 bg-n215 px-3 text-base font-semibold text-fg focus:outline-2 focus:outline-offset-1 focus:outline-acc"
            placeholder="Tu ID (como en el horario)"
            value={scoutName}
            onChange={(e) => setScoutName(e.target.value)}
          />
        </label>

        <TeamPicker value={teamNumber} onPick={setTeamNumber} />

        <div
          className={`flex flex-wrap items-center gap-2.5 text-sm ${status.tone === 'ok' ? 'text-grn' : status.tone === 'warn' ? 'text-acc-t' : 'text-n75'}`}
        >
          <StatusIcon size={18} weight="duotone" className="shrink-0" />
          <span className="min-w-[180px] flex-1">{status.text}</span>
          {side && (
            <span className={`rounded-full px-3 py-1.5 text-[13px] font-bold text-fg ${side === 'red' ? 'bg-bad-t' : 'bg-blu-t'}`}>
              {side === 'red' ? 'Roja' : 'Azul'}
              {mates.length > 0 && ` · con ${mates.join(', ')}`}
            </span>
          )}
        </div>

        {/* Alianzas del partido (del cronograma sincronizado) */}
        {round && (
          <div className="grid grid-cols-2 gap-2">
            {(['red', 'blue'] as const).map((k) => (
              <div
                key={k}
                className="flex flex-col gap-1.5 rounded-[14px] border-t-4 p-2.5"
                style={{
                  borderColor: `var(--${k === 'red' ? 'red' : 'blu'})`,
                  background: `color-mix(in oklch, var(--${k === 'red' ? 'red' : 'blu'}-t) 55%, var(--n215))`,
                }}
              >
                <div
                  className="flex items-center justify-between gap-1.5 text-xs font-extrabold uppercase tracking-[.06em]"
                  style={{ color: `var(--${k === 'red' ? 'red' : 'blu'})` }}
                >
                  <span>Alianza {k === 'red' ? 'roja' : 'azul'}</span>
                  <span className="font-mono font-medium normal-case tracking-normal text-n75">
                    {side ? (side === k ? 'tus aliados' : 'rivales') : ''}
                  </span>
                </div>
                {round[k].map((n) => {
                  const ns = String(n)
                  const selected = ns === t
                  const badge = selected
                    ? 'Escuteando'
                    : savedHere.has(ns)
                      ? 'Guardado'
                      : side === k
                        ? 'Aliado'
                        : n === team.number
                          ? 'Nosotros'
                          : ''
                  return (
                    <button
                      key={n}
                      aria-pressed={selected}
                      className="flex min-h-12 items-center gap-2 rounded-[10px] border-2 px-2.5 py-1.5 text-left"
                      style={{
                        borderColor: selected ? 'var(--acc)' : 'transparent',
                        background: selected ? 'color-mix(in oklch, var(--acc) 14%, var(--n215))' : 'var(--n215)',
                      }}
                      onClick={() => setTeamNumber(ns)}
                    >
                      <span className={`font-mono text-[17px] font-bold ${n === team.number ? 'text-acc-t' : ''}`}>{n}</span>
                      <span className="min-w-0 flex-1 truncate text-xs text-n75">{nameOf(n)}</span>
                      {badge && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${selected ? 'bg-acc text-on-acc' : badge === 'Guardado' ? 'bg-grn text-on-grn' : 'bg-n27'}`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        )}

        <MatchTimer
          mode={config.mode}
          onStatus={setTimer}
          onPhase={(p) => {
            const i = (phases as string[]).indexOf(p)
            if (i >= 0) setPhaseIdx(i)
          }}
        />

        {/* Fases: las 5 caben sin scroll horizontal */}
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${phases.length}, minmax(0, 1fr))` }}>
          {phases.map((p, i) => {
            const active = i === phaseIdx
            return (
              <button
                key={p}
                aria-pressed={active}
                className={`flex min-h-12 min-w-0 flex-col items-center justify-center rounded-[14px] border px-1 text-sm font-bold leading-tight ${active ? 'border-acc bg-acc text-on-acc' : 'border-n33 bg-n215'}`}
                onClick={() => setPhaseIdx(i)}
              >
                <span className="font-mono text-xs opacity-75">{phaseDone(p) && !active ? '✓' : i + 1}</span>
                <span className="w-full truncate text-center">{phaseShort[p] ?? phaseLabel[p]}</span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
          {config.fields
            .filter((f) => f.phase === phase)
            .map((field) => (
              <div
                key={field.id}
                className={`flex min-w-0 flex-col gap-3 rounded-2xl bg-n215 p-4 ${isWideField(field) ? 'col-span-full' : ''}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold">{field.label}</span>
                  <span className="text-[13px] text-n75">{fieldHint(field, values[field.id])}</span>
                </div>
                <FieldRenderer
                  field={field}
                  value={values[field.id]}
                  onChange={(v) => setValues((prev) => ({ ...prev, [field.id]: v }))}
                />
              </div>
            ))}
        </div>

        {dupWarning && <div className="desk:hidden">{dupWarning}</div>}
      </div>

      {/* Teléfono e iPad: barra fija al alcance del pulgar — fase anterior/siguiente y Guardar siempre visible */}
      <div className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 flex gap-2 border-t border-n33 bg-n165/95 px-4 py-2.5 backdrop-blur sm:bottom-0 sm:left-24 desk:hidden">
        <button
          aria-label="Fase anterior"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-n27 disabled:opacity-40"
          disabled={phaseIdx === 0}
          onClick={() => setPhaseIdx(phaseIdx - 1)}
        >
          <CaretLeftIcon size={22} weight="bold" />
        </button>
        <button
          aria-label="Fase siguiente"
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-n27 disabled:opacity-40"
          disabled={phaseIdx >= phases.length - 1}
          onClick={() => setPhaseIdx(phaseIdx + 1)}
        >
          <CaretRightIcon size={22} weight="bold" />
        </button>
        {saveButton(false)}
      </div>

      {/* Compu: panel de resumen con Guardar fijo */}
      <aside className="sticky top-4 hidden flex-col gap-4 rounded-[18px] bg-n215 p-5 desk:flex">
        <span className="text-[13px] text-n75">
          Resumen · P{m || '—'} · {t || '—'}
          {when && ` · ${when}`}
        </span>
        {hasPoints && (
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[52px] font-bold leading-none">{livePts}</span>
            <span className="text-n75">pts estimados</span>
          </div>
        )}
        <div className="flex max-h-[45vh] flex-col gap-0.5 overflow-y-auto">
          {summaryFields.map((f) => (
            <div key={f.id} className="flex justify-between gap-3 py-2 text-sm">
              <span className="truncate text-n75">{f.label}</span>
              <span className="font-mono font-bold">{fmt(f)}</span>
            </div>
          ))}
        </div>
        {dupWarning}
        {saveButton(true)}
      </aside>

      {/* Guardado: el momento de marca. El botón "Siguiente partido" responde desde el primer cuadro; el destello va solo detrás. */}
      {savedMatch && (
        <div
          data-chrome
          className="tk-space tk-saved fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 overflow-auto bg-brand p-6 text-center"
        >
          <span aria-hidden className="tk-outline pointer-events-none absolute inset-x-0 -bottom-[0.12em] text-[min(46vw,340px)] text-white/15">
            {team.number}
          </span>
          {isTK ? (
            <img src={logoNeon} alt="" className="tk-neon tk-flash relative h-24 w-auto" />
          ) : (
            <span className="relative flex h-[72px] w-[72px] items-center justify-center rounded-full bg-grn text-on-grn">
              <CheckIcon size={38} weight="bold" />
            </span>
          )}
          <p role="status" className="tk-display relative text-[44px] font-bold leading-none">Guardado</p>
          <span aria-hidden className="tk-rule relative flex w-[120px] flex-col gap-[3px]">
            <span className="h-[2px] bg-white/80" />
            <span className="h-[2px] bg-white/80" />
          </span>
          <p className="relative text-[17px] text-n75">
            Partido <b className="font-mono text-fg tabular-nums">{savedMatch.matchNumber}</b> · Equipo{' '}
            <b className="font-mono text-fg tabular-nums">{savedMatch.teamNumber}</b>
            {timeOf(savedMatch.matchNumber) && ` · ${matchTimeLabel(timeOf(savedMatch.matchNumber))}`}
          </p>
          <div className="relative rounded-[14px] bg-white p-3.5">
            <QrCode text={compressMatch(savedMatch)} />
          </div>
          <p className="relative max-w-[34ch] text-sm text-n75">Que la central lo escanee en Partidos → Escanear QR. No necesita internet.</p>
          <div className="relative flex w-full max-w-[340px] flex-col gap-2">
            {nextNum !== null && (
              <button
                className="min-h-[60px] rounded-[14px] bg-acc px-3 text-[17px] font-extrabold text-on-acc"
                onClick={() => {
                  setMatchNumber(String(nextNum))
                  if (nextTurn) setTeamNumber(String(nextTurn.teamNumber))
                  setSavedMatch(null)
                }}
              >
                Siguiente partido · P{nextNum}
                {nextTurn ? ` · ${nextTurn.teamNumber}` : ''}
                {timeOf(nextNum) && ` · ${matchTimeLabel(timeOf(nextNum))}`}
              </button>
            )}
            <button className="min-h-14 rounded-[14px] bg-n27 font-bold" onClick={() => setSavedMatch(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
