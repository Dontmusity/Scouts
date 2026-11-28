import { lazy, Suspense, useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  ChartBarIcon,
  ClipboardTextIcon,
  CalendarDotsIcon,
  GearSixIcon,
  HardDrivesIcon,
  ListChecksIcon,
  UserListIcon,
  WrenchIcon,
  type Icon,
} from '@phosphor-icons/react'
import { useScoutStore } from './store/useScoutStore'
import { usePitStore } from './store/usePitStore'
import { useDisplayPrefsStore } from './store/useDisplayPrefsStore'
import { useOnline } from './lib/useOnline'
import { BRAND, useTeam, mayaGlyphs } from './data/team'
import { MatchForm } from './components/MatchForm'
import { ConfigEditor } from './components/ConfigEditor'
import { MatchList } from './components/MatchList'
import { EventsTab } from './components/EventsTab'
import { PitScouting } from './components/PitScouting'
import { ScoutScheduleTab } from './components/ScoutScheduleTab'
import { logoNeon, logoStar } from './components/brand'

const Dashboard = lazy(() => import('./components/Dashboard/Dashboard').then((m) => ({ default: m.Dashboard })))

type Tab = 'scout' | 'matches' | 'pit' | 'events' | 'schedule' | 'dashboard' | 'admin'

const tabs: { id: Tab; label: string; icon: Icon }[] = [
  { id: 'scout', label: 'Scouting', icon: ClipboardTextIcon },
  { id: 'matches', label: 'Partidos', icon: ListChecksIcon },
  { id: 'pit', label: 'Pit', icon: WrenchIcon },
  { id: 'events', label: 'Eventos', icon: CalendarDotsIcon },
  { id: 'schedule', label: 'Horario', icon: UserListIcon },
  { id: 'dashboard', label: 'Análisis', icon: ChartBarIcon },
  { id: 'admin', label: 'Ajustes', icon: GearSixIcon },
]

export default function App() {
  const { init, loaded, config, matches } = useScoutStore()
  const initPit = usePitStore((s) => s.init)
  const { theme, accFRC, accFTC } = useDisplayPrefsStore()
  const team = useTeam()
  const online = useOnline()
  const [tab, setTab] = useState<Tab>('scout')
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()

  useEffect(() => {
    init()
  }, [init])

  // "Escutear →" desde Horario abre Scouting (MatchForm llena partido y equipo con el mismo evento)
  useEffect(() => {
    const go = () => setTab('scout')
    window.addEventListener('tk:goto-scout', go)
    return () => window.removeEventListener('tk:goto-scout', go)
  }, [])

  useEffect(() => {
    if (loaded) initPit()
  }, [loaded, initPit])

  // Tema y acento viven en <html> para que los tokens lleguen también a modales y overlays
  useEffect(() => {
    document.documentElement.dataset.tk = theme
    document.documentElement.dataset.acc = config.mode === 'FTC' ? accFTC : accFRC
  }, [theme, accFRC, accFTC, config.mode])

  if (!loaded) {
    return <div className="p-8 text-center text-n72">Cargando…</div>
  }

  const subtitle = `${config.gameName} · ${config.season}`
  // Tamán Keet usa su estrella; otro equipo que use la app ve su número.
  const logo =
    team.number === BRAND.number ? (
      <img src={logoStar} alt={BRAND.name} className="h-11 w-11 shrink-0 object-contain" />
    ) : (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-extrabold text-brand">
        {team.number}
      </div>
    )

  const navButton = (t: (typeof tabs)[number], variant: 'bar' | 'rail' | 'wide') => {
    const active = tab === t.id
    const I = t.icon
    const icon = <I size={24} className="shrink-0" weight={active ? 'fill' : 'duotone'} />
    const tone = active ? 'text-fg' : 'text-n75'
    if (variant === 'wide')
      return (
        <button
          key={t.id}
          className={`flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 font-semibold ${tone} ${active ? 'bg-n27' : ''}`}
          onClick={() => setTab(t.id)}
        >
          {icon}
          {t.label}
        </button>
      )
    return (
      <button
        key={t.id}
        className={`flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-xs font-bold ${tone}`}
        onClick={() => setTab(t.id)}
      >
        <span className={`flex h-[30px] w-[52px] items-center justify-center rounded-full ${active ? 'bg-n27' : ''}`}>{icon}</span>
        {t.label}
      </button>
    )
  }

  return (
    <div className="tk-root tk-space min-h-screen text-fg sm:flex">
      {/* iPad: riel angosto · compu (≥1080): riel ancho con marca */}
      <aside data-chrome className="tk-space sticky top-0 hidden h-screen shrink-0 flex-col bg-brand p-3 sm:flex sm:w-24 desk:w-60">
        {/* iPad: solo el logo arriba */}
        <div className="mb-6 flex justify-center desk:hidden">{logo}</div>
        <nav className="flex flex-col gap-1 desk:hidden">{tabs.map((t) => navButton(t, 'rail'))}</nav>
        <nav className="hidden flex-col gap-1 desk:flex">{tabs.map((t) => navButton(t, 'wide'))}</nav>
        <div className="mt-auto hidden desk:block">
          {/* Equipo que usa la app (si no es Tamán Keet; si lo es, basta con el logo neón de abajo) */}
          <div className={`mb-4 flex items-center gap-3 px-2 ${team.number === BRAND.number ? 'hidden' : ''}`}>
            {logo}
            <div className="min-w-0">
              <p className="line-clamp-2 font-extrabold leading-tight">
                {team.name} {team.number}
              </p>
              <p className="truncate font-mono text-xs uppercase text-n75">{subtitle}</p>
            </div>
          </div>
          {/* Marca fija: siempre Tamán Keet 3933, lo use el equipo que lo use */}
          <div className="mb-3 flex items-end justify-between gap-2 px-2" title={`${BRAND.name} ${BRAND.number}`}>
            <div className="flex min-w-0 flex-col items-start">
              <img src={logoNeon} alt="" className="tk-neon -ml-1 h-[92px] w-auto" />
              <span className="tk-display text-[22px] leading-none">{BRAND.name}</span>
              <span className="tk-label text-xs text-n75">{BRAND.number}</span>
            </div>
            <span className="tk-maya flex flex-col gap-1 text-2xl">
              {mayaGlyphs(BRAND.number).map((g, i) => (
                <span key={i}>{g}</span>
              ))}
            </span>
          </div>
          <p className="flex items-center gap-2 rounded-xl bg-n27 p-3 text-xs">
            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-grn' : 'bg-warn'}`} />
            <HardDrivesIcon size={16} />
            <span className="tabular-nums">{matches.length}</span> guardados · {online ? 'en línea' : 'sin red'}
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Teléfono: encabezado de marca con ajustes en el engrane */}
        <header data-chrome className="tk-space flex items-center gap-3 bg-brand px-4 py-3 sm:hidden">
          {logo}
          <div className="min-w-0 flex-1">
            <p className="truncate font-extrabold leading-tight">
              {team.name} {team.number}
            </p>
            <p className="truncate font-mono text-xs uppercase text-n75">{subtitle}</p>
          </div>
          {/* Estado honesto: punto de red real + partidos guardados en este teléfono (antes un WifiSlash fijo que parecía "sin señal") */}
          <span
            key={matches.length}
            className="tk-pulse flex min-h-8 items-center gap-1.5 rounded-full bg-n27 px-3 font-mono text-xs tabular-nums"
            title={`${online ? 'En línea' : 'Sin red — todo se guarda en este teléfono'} · ${matches.length} partidos guardados aquí`}
          >
            <span aria-hidden className={`h-2 w-2 rounded-full ${online ? 'bg-grn' : 'bg-warn'}`} />
            <HardDrivesIcon size={14} />
            {matches.length}
            <span className="sr-only">{online ? 'en línea' : 'sin red'}, partidos guardados</span>
          </span>
          <button className="flex h-11 w-11 items-center justify-center rounded-xl" aria-label="Ajustes" onClick={() => setTab('admin')}>
            <GearSixIcon size={24} weight={tab === 'admin' ? 'fill' : 'duotone'} />
          </button>
        </header>

        {needRefresh && (
          <button className="w-full bg-acc py-2 text-sm font-bold text-on-acc" onClick={() => updateServiceWorker(true)}>
            Hay una versión nueva — toca para actualizar
          </button>
        )}

        <main className="mx-auto max-w-[1240px] pb-24 sm:pb-8">
          {/* Scouting queda montado aunque cambies de pestaña: ir a ver tu turno a mitad del partido no borra lo capturado */}
          <div hidden={tab !== 'scout'}>
            <MatchForm key={config.gameId} />
          </div>
          {tab === 'matches' && <MatchList />}
          {tab === 'pit' && <PitScouting />}
          {tab === 'events' && <EventsTab />}
          {tab === 'schedule' && <ScoutScheduleTab />}
          {tab === 'dashboard' && (
            <Suspense fallback={<div className="p-8 text-center text-n60">Cargando análisis…</div>}>
              <Dashboard />
            </Suspense>
          )}
          {tab === 'admin' && <ConfigEditor />}
        </main>
      </div>

      <nav data-chrome className="fixed bottom-0 left-0 right-0 flex bg-brand pb-[env(safe-area-inset-bottom)] sm:hidden">
        {tabs.filter((t) => t.id !== 'admin').map((t) => navButton(t, 'bar'))}
      </nav>
    </div>
  )
}
