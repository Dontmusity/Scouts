import { useState } from 'react'

/**
 * Barras horizontales: número de equipo · barra · valor. Ordenadas de mayor a menor,
 * sin scroll dentro del scroll (top 8 + "Ver los N"), y sin barras vacías cuando no
 * hay datos: un tablero de ceros se lee como "estos equipos son malos", no como "falta escanear".
 */
export function Bars({
  rows,
  us,
  decimals = 0,
  emptyText = 'Sin datos todavía — escanea partidos en Partidos → Escanear QR.',
}: {
  rows: { team: string; value: number }[]
  us: string
  decimals?: number
  emptyText?: string
}) {
  const [all, setAll] = useState(false)
  const sorted = rows.slice().sort((a, b) => b.value - a.value)
  if (sorted.length === 0 || sorted.every((r) => r.value === 0)) {
    return <p className="rounded-[14px] border border-dashed border-n33 p-4 text-sm text-n75">{emptyText}</p>
  }
  const max = Math.max(...sorted.map((r) => r.value), 0) || 1
  const shown = all ? sorted : sorted.slice(0, 8)
  const fmt = (v: number) => (Object.is(Math.round(v * 10 ** decimals), -0) ? 0 : v).toFixed(decimals)
  return (
    <div className="flex flex-col gap-3">
      <span className="text-xs text-n75">Ordenado de mayor a menor</span>
      {shown.map((r) => {
        const mine = r.team === us
        return (
          <div key={r.team} className="grid grid-cols-[64px_minmax(0,1fr)_48px] items-center gap-2.5">
            <span className={`w-fit rounded-md px-1 font-mono text-sm font-bold tabular-nums ${mine ? 'text-acc-t ring-2 ring-acc' : ''}`}>{r.team}</span>
            <div className="h-[22px] rounded-[10px] bg-n27">
              <div className={`h-full rounded-[10px] ${mine ? 'bg-acc' : 'bg-n72'}`} style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} />
            </div>
            <span className="text-right font-mono text-sm tabular-nums">{fmt(r.value)}</span>
          </div>
        )
      })}
      {sorted.length > 8 && (
        <button className="min-h-11 w-fit rounded-[10px] border border-n33 px-3.5 text-sm font-semibold" onClick={() => setAll((v) => !v)}>
          {all ? 'Ver menos' : `Ver los ${sorted.length}`}
        </button>
      )}
    </div>
  )
}
