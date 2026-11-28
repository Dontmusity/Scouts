import { useEffect, useState } from 'react'

/**
 * Reloj compartido para "AHORA", "SIGUE" y las cuentas regresivas. Se refresca
 * cada `ms` (30 s por defecto), así una pestaña que se queda abierta no muestra
 * un turno viejo como actual.
 */
export function useNow(ms = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), ms)
    // Al volver a la app (teléfono bloqueado, otra pestaña) se actualiza de inmediato.
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [ms])
  return now
}

/** "en 6 min", "en 1 h 05", "ya" — para la tarjeta "Tu siguiente". */
export function untilLabel(target: number | null, now: number): string {
  if (!target) return ''
  const min = Math.round((target - now) / 60_000)
  if (min <= 0) return 'ya'
  if (min < 60) return `en ${min} min`
  return `en ${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}
