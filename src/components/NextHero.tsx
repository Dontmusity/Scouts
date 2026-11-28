import { CaretRightIcon } from '@phosphor-icons/react'
import { formatMatchTime } from '../lib/matchTime'
import { untilLabel } from '../lib/useNow'

/**
 * Tarjeta "Tu siguiente" / "Nuestro siguiente partido": la única banda de marca
 * por pantalla (composición del banner del manual: P# · doble línea · etiqueta),
 * con cuenta regresiva y una acción a un toque.
 */
export function NextHero({
  label,
  matchNumber,
  time,
  now,
  team,
  alliance,
  station,
  highlight,
  actionLabel,
  onAction,
}: {
  label: string
  matchNumber: number
  time: number | null
  now: number
  team?: number
  alliance?: 'red' | 'blue' | null
  station?: number
  /** Número a marcar con el anillo de "mi equipo" (blanco sobre la banda). */
  highlight?: boolean
  actionLabel: string
  onAction: () => void
}) {
  const until = untilLabel(time, now)
  return (
    <button
      data-chrome
      onClick={onAction}
      className="tk-space tk-sweep flex min-h-20 w-full items-center gap-3.5 overflow-hidden rounded-[18px] bg-brand px-4 py-3 text-left"
    >
      <span className="font-mono text-[32px] font-bold leading-none tabular-nums">P{matchNumber}</span>
      <span aria-hidden className="flex h-11 shrink-0 gap-[3px]">
        <span className="w-[2px] bg-white/80" />
        <span className="w-[2px] bg-white/80" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="tk-label text-xs text-n75">{label}</span>
          {time && (
            <span className="font-mono text-xs font-bold tabular-nums">
              {formatMatchTime(time)}
              {until && ` · ${until}`}
            </span>
          )}
        </span>
        {(team || alliance) && (
          <span className="flex flex-wrap items-center gap-2">
            {team && (
              <span className={`rounded-[10px] px-1.5 font-mono text-[17px] font-bold tabular-nums ${highlight ? 'ring-2 ring-white' : ''}`}>
                {team}
              </span>
            )}
            {alliance && (
              <span className={`rounded-[10px] px-2 py-0.5 text-xs font-bold text-white ${alliance === 'red' ? 'bg-bad' : 'bg-blu'}`}>
                {alliance === 'red' ? 'Roja' : 'Azul'}
                {station ? ` ${station}` : ''}
              </span>
            )}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-bold">
        {actionLabel}
        <CaretRightIcon size={16} weight="bold" />
      </span>
    </button>
  )
}

/** Abre Scouting con partido y equipo ya llenos (desde Horario). */
export function gotoScout(matchNumber: number, teamNumber?: number) {
  window.dispatchEvent(new CustomEvent('tk:goto-scout', { detail: { matchNumber, teamNumber } }))
}
