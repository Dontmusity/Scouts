import { useState } from 'react'
import { CaretDownIcon, CheckCircleIcon, ClockIcon, CloudArrowDownIcon, WarningIcon } from '@phosphor-icons/react'
import { matchTimeLabel, useMatchTimes } from '../lib/matchTime'
import { useNow } from '../lib/useNow'
import { NextHero } from './NextHero'
import { useScoutStore } from '../store/useScoutStore'
import { useEventStore } from '../store/useEventStore'
import { useTeam } from '../data/team'
import { NexusPanel } from './NexusPanel'
import { Field, Spinner, inputCls } from './ui'

export function EventsTab() {
  const mode = useScoutStore((s) => s.config.mode)
  const {
    tbaApiKey, tbaEventKey, setTbaApiKey, setTbaEventKey, syncFrc,
    ftcSeason, ftcEventCode, setFtcSeason, setFtcEventCode, syncFtc,
    ftcSource, setFtcSource, toaApiKey, setToaApiKey, toaEventKey, setToaEventKey,
    teams, rankings, matches, syncing, error, scheduleError, lastSyncedAt,
  } = useEventStore()
  const frc = mode === 'FRC'
  const team = useTeam()
  const toa = !frc && ftcSource === 'toa'
  const code = frc ? tbaEventKey : toa ? toaEventKey : ftcEventCode
  const sourceName = frc ? 'The Blue Alliance' : toa ? 'The Orange Alliance' : 'FTCScout'
  const us = team.number
  const nameOf = (n: number) => teams.find((t) => t.teamNumber === n)?.name ?? ''
  const timeOf = useMatchTimes()
  const [onlyUs, setOnlyUs] = useState(false)
  const schedule = matches
    .slice()
    .sort((a, b) => a.matchNumber - b.matchNumber)
    .filter((m) => !onlyUs || m.red.includes(us) || m.blue.includes(us))
  // Siguiente partido = el primero que todavía no tiene resultado publicado.
  const nextNumber = schedule.find((m) => m.redScore === null && m.blueScore === null)?.matchNumber
  // Los ya jugados se esconden hasta pedirlos: lo que importa en la arena es lo que viene.
  const [showPlayed, setShowPlayed] = useState(false)
  const played = schedule.filter((m) => m.redScore !== null || m.blueScore !== null)
  const hiddenPlayed = !showPlayed && nextNumber !== undefined ? played.length : 0
  const visible = hiddenPlayed ? schedule.filter((m) => !played.includes(m)) : schedule
  const now = useNow()
  const ourNext = matches
    .slice()
    .sort((a, b) => a.matchNumber - b.matchNumber)
    .find((m) => m.redScore === null && m.blueScore === null && (m.red.includes(us) || m.blue.includes(us)))
  // Sin datos o con un error, las fuentes van arriba (hay que arreglarlas primero).
  const sourcesFirst = !lastSyncedAt || !!error
  const [sourcesOpen, setSourcesOpen] = useState(!lastSyncedAt || !!error || !!scheduleError)

  const sourcesBlock = (
      <>
      {/* Fuentes de datos: abiertas mientras no haya datos o haya un error; ya sincronizado, se pliegan al final */}
      <details
        open={sourcesOpen}
        onToggle={(e) => setSourcesOpen((e.currentTarget as HTMLDetailsElement).open)}
        className="group flex flex-col gap-4"
      >
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[14px] bg-n215 px-[18px] py-3">
          <span className="flex min-w-0 flex-col">
            <span className="text-lg font-bold">Fuentes de datos</span>
            <span className="truncate text-xs text-n75">
              {sourceName} · Nexus
              {lastSyncedAt ? ` · sincronizado ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ' · sin sincronizar'}
            </span>
          </span>
          <CaretDownIcon size={20} className="shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-4">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] items-start gap-4">
          <section className="flex flex-col gap-3.5 rounded-[18px] bg-n215 p-[18px]">
            <div className="flex items-center gap-2.5">
              <CloudArrowDownIcon size={24} weight="duotone" className="text-acc-t" />
              <span className="text-lg font-bold">{sourceName}</span>
            </div>
            {/* FTC: dos fuentes posibles. FTCScout no pide llave; The Orange Alliance sí. */}
            {!frc && (
              <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-n19 p-1" role="radiogroup" aria-label="Fuente de datos FTC">
                {(
                  [
                    ['ftcscout', 'FTCScout'],
                    ['toa', 'The Orange Alliance'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={ftcSource === id}
                    className={`min-h-11 rounded-[10px] px-2 text-sm font-bold ${ftcSource === id ? 'bg-acc text-on-acc' : 'text-n75'}`}
                    onClick={() => setFtcSource(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              {frc ? (
                <>
                  <Field label="Clave de API">
                    <input className={inputCls} value={tbaApiKey} onChange={(e) => setTbaApiKey(e.target.value)} placeholder="X-TBA-Auth-Key" />
                  </Field>
                  <Field label="Clave del evento">
                    <input className={`${inputCls} uppercase`} value={tbaEventKey} onChange={(e) => setTbaEventKey(e.target.value.toLowerCase())} placeholder="2026MXMO" />
                  </Field>
                </>
              ) : toa ? (
                <>
                  <Field label="Llave de TOA">
                    <input className={inputCls} value={toaApiKey} onChange={(e) => setToaApiKey(e.target.value)} placeholder="X-TOA-Key" />
                  </Field>
                  <Field label="Clave del evento">
                    <input className={`${inputCls} uppercase`} value={toaEventKey} onChange={(e) => setToaEventKey(e.target.value)} placeholder="2425-USCA-SDQ1" />
                  </Field>
                </>
              ) : (
                <>
                  <Field label="Temporada">
                    <input className={inputCls} type="number" value={ftcSeason} onChange={(e) => setFtcSeason(Number(e.target.value))} />
                  </Field>
                  <Field label="Código de evento">
                    <input className={`${inputCls} uppercase`} value={ftcEventCode} onChange={(e) => setFtcEventCode(e.target.value)} placeholder="USTXCMPCA" />
                  </Field>
                </>
              )}
            </div>
            {toa && (
              <p className="text-xs text-n75">
                La llave se pide gratis en tu cuenta de{' '}
                <a className="text-acc-t underline" href="https://theorangealliance.org" target="_blank" rel="noreferrer">
                  theorangealliance.org
                </a>
                . La clave del evento es la de su URL (temporada-región-código, p. ej. 2425-USCA-SDQ1). Se guarda solo en este dispositivo.
              </p>
            )}
            {frc && (
              <p className="text-xs text-n75">
                La clave se obtiene gratis en{' '}
                <a className="text-acc-t underline" href="https://www.thebluealliance.com/account" target="_blank" rel="noreferrer">
                  thebluealliance.com/account
                </a>{' '}
                → "Read API Keys". Se guarda solo en este dispositivo.
              </p>
            )}
            <button
              className="flex min-h-14 items-center justify-center gap-2.5 rounded-[14px] bg-acc font-extrabold text-on-acc disabled:opacity-40"
              disabled={syncing || !code || (frc && !tbaApiKey) || (toa && !toaApiKey)}
              onClick={frc ? syncFrc : syncFtc}
            >
              Sincronizar con {frc ? 'TBA' : toa ? 'The Orange Alliance' : 'FTCScout'}
            </button>

            {syncing ? (
              <p className="flex items-center gap-2.5 text-sm text-n75">
                <Spinner />
                Sincronizando…
              </p>
            ) : error ? (
              <p className="flex items-start gap-2.5 rounded-xl bg-bad-t p-3 text-sm">
                <WarningIcon size={18} weight="duotone" className="mt-0.5 shrink-0" />
                {error} Lo ya guardado no se pierde.
              </p>
            ) : lastSyncedAt ? (
              <p className="flex items-center gap-2.5 text-sm text-grn">
                <CheckCircleIcon size={18} weight="fill" className="shrink-0" />
                {matches.length} partidos del cronograma cargados · {code.toUpperCase()}
              </p>
            ) : (
              <p className="text-sm text-n75">Sin datos oficiales cargados. Sincroniza cuando tengas internet.</p>
            )}

            {/* El cronograma puede fallar o no estar publicado aunque equipos y rankings sí bajen */}
            {!syncing && scheduleError && (
              <p className="flex items-start gap-2.5 rounded-xl bg-warn-t p-3 text-sm">
                <WarningIcon size={18} weight="duotone" className="mt-0.5 shrink-0 text-warn" />
                {scheduleError}
              </p>
            )}
            {!syncing && lastSyncedAt && !scheduleError && !error && matches.length === 0 && (
              <p className="flex items-start gap-2.5 rounded-xl bg-warn-t p-3 text-sm">
                <WarningIcon size={18} weight="duotone" className="mt-0.5 shrink-0 text-warn" />
                El evento sincronizó, pero todavía no hay cronograma publicado. El autocompletado empezará a funcionar cuando lo
                publiquen (vuelve a sincronizar).
              </p>
            )}
            {lastSyncedAt && <p className="text-xs text-n75">Última sincronización: {new Date(lastSyncedAt).toLocaleString()}</p>}
          </section>

          <NexusPanel />
        </div>
        </div>
      </details>
      </>
  )

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-5 p-4 text-left sm:p-6">
      <h1>Eventos</h1>

{sourcesFirst && sourcesBlock}

      <section className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2">
            <ClockIcon size={22} weight="duotone" className="text-acc-t" />
            Cronograma
          </h2>
          {matches.length > 0 && (
            <button
              aria-pressed={onlyUs}
              className={`min-h-11 rounded-[10px] px-3.5 text-sm font-bold ${onlyUs ? 'bg-acc text-on-acc' : 'bg-n27'}`}
              onClick={() => setOnlyUs((v) => !v)}
            >
              Solo partidos de {us}
            </button>
          )}
        </div>
        {ourNext && (
          <NextHero
            label="Nuestro siguiente"
            matchNumber={ourNext.matchNumber}
            time={timeOf(ourNext.matchNumber)?.time ?? null}
            now={now}
            team={us}
            highlight
            alliance={ourNext.red.includes(us) ? 'red' : 'blue'}
            station={(ourNext.red.includes(us) ? ourNext.red : ourNext.blue).indexOf(us) + 1}
            actionLabel="Ver"
            onAction={() => document.getElementById(`partido-${ourNext.matchNumber}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
          />
        )}
        {hiddenPlayed > 0 && (
          <button className="min-h-11 w-fit rounded-[10px] border border-n33 px-3.5 text-sm font-semibold" onClick={() => setShowPlayed(true)}>
            Mostrar jugados ({hiddenPlayed})
          </button>
        )}
        {schedule.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {visible.map((m) => {
              const t = timeOf(m.matchNumber)
              const ours = m.red.includes(us) || m.blue.includes(us)
              const isNext = m.matchNumber === nextNumber
              const played = m.redScore !== null || m.blueScore !== null
              // "Mi equipo": siempre el mismo anillo de acento (antes era un subrayado que parecía enlace)
              const teamsOf = (list: number[]) =>
                list.map((n) => (
                  <span key={n} className={`rounded-md px-1 font-mono font-bold tabular-nums ${n === us ? 'ring-2 ring-acc' : ''}`}>
                    {n}
                  </span>
                ))
              // Estado de la hora: real (fg), estimada ≈ (warn), oficial (n75)
              const timeTone = t?.kind === 'actual' ? 'text-fg' : t?.kind === 'estimated' ? 'text-warn' : 'text-n75'
              const redWon = played && (m.redScore ?? 0) > (m.blueScore ?? 0)
              const blueWon = played && (m.blueScore ?? 0) > (m.redScore ?? 0)
              return (
                <div
                  key={m.matchNumber}
                  id={`partido-${m.matchNumber}`}
                  className={`grid min-h-14 scroll-mt-20 grid-cols-[86px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[14px] px-3 py-2.5 text-[15px] ${isNext ? 'outline outline-2 outline-acc' : ''} ${ours ? 'border-l-[3px] border-acc bg-acc/10' : played ? 'bg-n165' : 'bg-n215'}`}
                >
                  <span className="flex flex-col items-start leading-tight">
                    <span className="font-mono text-base font-bold tabular-nums">P{m.matchNumber}</span>
                    <span className={`whitespace-nowrap font-mono text-xs tabular-nums ${timeTone}`}>{t ? matchTimeLabel(t) : '—'}</span>
                    {isNext && <span className="tk-label mt-1 rounded-[10px] bg-acc px-1.5 text-xs text-on-acc">Sigue</span>}
                  </span>
                  <span className="flex min-w-0 flex-wrap gap-x-2 gap-y-1">
                    <span className="flex flex-wrap gap-1.5 rounded-[10px] border-2 border-bad/70 bg-bad-t px-1.5 py-0.5">{teamsOf(m.red)}</span>
                    <span className="flex flex-wrap gap-1.5 rounded-[10px] border-2 border-blu/70 bg-blu-t px-1.5 py-0.5">{teamsOf(m.blue)}</span>
                  </span>
                  <span className="text-right font-mono text-sm tabular-nums">
                    {played && (
                      <>
                        <span className={redWon ? 'font-bold' : 'text-n75'}>{m.redScore ?? '—'}</span>
                        <span className="text-n75">–</span>
                        <span className={blueWon ? 'font-bold' : 'text-n75'}>{m.blueScore ?? '—'}</span>
                      </>
                    )}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-n33 p-6 text-n75">
            {onlyUs && matches.length > 0
              ? `El equipo ${us} no aparece en el cronograma.`
              : 'El cronograma con horarios aparece después de sincronizar el evento.'}
          </div>
        )}
        {matches.length > 0 && (
          <p className="text-xs text-n75">"≈" = hora estimada con el retraso real del evento (TBA/Nexus) · "jugó" = hora real de inicio.</p>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2>Rankings oficiales</h2>
        {rankings.length > 0 ? (
          <div className="overflow-hidden rounded-2xl bg-n215">
            <div className="grid grid-cols-[30px_52px_minmax(0,1fr)_58px_42px] sm:grid-cols-[44px_80px_minmax(0,1fr)_80px_56px] gap-2 bg-n19 px-3.5 py-3 text-xs font-bold text-n75">
              <span>#</span>
              <span>Equipo</span>
              <span>Nombre</span>
              <span>V-D-E</span>
              <span className="text-right">RP</span>
            </div>
            {rankings.map((r) => (
              <div
                key={r.teamNumber}
                className={`grid grid-cols-[30px_52px_minmax(0,1fr)_58px_42px] sm:grid-cols-[44px_80px_minmax(0,1fr)_80px_56px] items-center gap-2 px-3.5 py-3 text-[15px] ${r.teamNumber === us ? 'border-l-[3px] border-acc bg-acc/10' : ''}`}
              >
                <span className="font-mono font-bold text-n75">{r.rank}</span>
                <span className={`w-fit rounded-md px-1 font-mono font-bold tabular-nums ${r.teamNumber === us ? 'ring-2 ring-acc' : ''}`}>{r.teamNumber}</span>
                <span className="truncate">{nameOf(r.teamNumber)}</span>
                <span className="font-mono text-[13px]">
                  {r.wins}-{r.losses}-{r.ties ?? 0}
                </span>
                <span className="text-right font-mono">{r.rp == null ? '—' : r.rp.toFixed(2)}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-n33 p-6 text-n75">Los rankings aparecen después de sincronizar el evento.</div>
        )}
      </section>
{!sourcesFirst && sourcesBlock}
    </div>
  )
}
