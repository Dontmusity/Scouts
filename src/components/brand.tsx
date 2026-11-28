/** Piezas de la identidad visual Tamán Keet (logos, mascota, destello). */
import logoStar from '../assets/brand/logo-star.webp'
import logoNeon from '../assets/brand/logo-neon.webp'
import mascotWave from '../assets/brand/mascot-wave.webp'
import mascotRocket from '../assets/brand/mascot-rocket.webp'
import mascotWalk from '../assets/brand/mascot-walk.webp'
import telescope from '../assets/brand/telescope.webp'

export { logoStar, logoNeon }

const MASCOTS = { wave: mascotWave, rocket: mascotRocket, walk: mascotWalk, telescope }

/**
 * Ilustración de línea blanca de la marca. Se pinta con el color de texto
 * (máscara CSS), así funciona igual en tema oscuro, claro y sobre la banda azul.
 */
export function Mascot({ kind, size = 96, className = '' }: { kind: keyof typeof MASCOTS; size?: number; className?: string }) {
  const url = `url("${MASCOTS[kind]}")`
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ width: size, height: size, WebkitMask: `${url} center / contain no-repeat`, mask: `${url} center / contain no-repeat` }}
    />
  )
}

/**
 * Destello de 4 puntas con rayitos — la estrella de las ilustraciones de la
 * marca. Marca a los scouts comprometidos (antes era un emoji ⭐).
 */
export function Sparkle({ size = 22, filled = false, className = '' }: { size?: number; filled?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path
        d="M12 2.5 13.4 9 18.5 5.6 15 10.6 21.5 12 15 13.4 18.4 18.4 13.4 15 12 21.5 10.6 15 5.6 18.4 9 13.4 2.5 12 9 10.6 5.5 5.6 10.6 9Z"
        strokeWidth={1.6}
        fill={filled ? 'currentColor' : 'none'}
        fillOpacity={filled ? 0.25 : 0}
      />
      {filled && <path d="M7.6 4.6 8.4 5.8M16.6 4.4 15.9 5.7M19.6 8.2 18.5 9M19.8 15.8 18.6 15.3M4.4 8.6 5.6 9.1M4.4 15.8 5.6 15.2" strokeWidth={1.1} />}
    </svg>
  )
}
