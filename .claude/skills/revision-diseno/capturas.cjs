// Capturas de todas las pestañas con datos de ejemplo, para revisar el diseño.
// Uso: node .claude/skills/revision-diseno/capturas.cjs <carpeta> [url]
// Requiere `npx vite preview --port 4173` corriendo (o pasa otra url).
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const out = process.argv[2] || 'capturas'
const url = process.argv[3] || 'http://localhost:4173/'
fs.mkdirSync(out, { recursive: true })

const VIEWPORTS = { telefono: { width: 390, height: 844 }, ipad: { width: 820, height: 1180 }, compu: { width: 1280, height: 860 } }
const TABS = ['Scouting', 'Partidos', 'Pit', 'Eventos', 'Horario', 'Análisis', 'Ajustes']

function seed() {
  const now = Date.now()
  const teams = [3933, 254, 1678, 118, 148, 971, 111, 222, 333, 444, 555, 666, 777, 888, 999, 1323, 2056, 4414]
  let r = 7
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  const matches = Array.from({ length: 18 }, (_, i) => {
    const sh = teams.slice().sort(() => rnd() - 0.5)
    const played = i < 5
    return {
      matchNumber: i + 1, red: sh.slice(0, 3), blue: sh.slice(3, 6),
      redScore: played ? 60 + Math.round(rnd() * 80) : null, blueScore: played ? 60 + Math.round(rnd() * 80) : null,
      redBreakdown: null, blueBreakdown: null,
      scheduledTime: now - 40 * 60e3 + i * 8 * 60e3, predictedTime: null, actualTime: played ? now - 40 * 60e3 + i * 8 * 60e3 : null,
    }
  })
  const rankings = teams.map((t, i) => ({ rank: i + 1, teamNumber: t, wins: 3 - (i % 4), losses: i % 4, ties: 0, rp: 2.5 - i * 0.1 }))
  const eventTeams = teams.map((t) => ({ teamNumber: t, name: `Equipo ${t}` }))
  const scouts = ['Ana', 'Beto', 'Carla', 'Dani', 'Eli', 'Fer', 'Gabo', 'Hugo', 'Iris', 'Juan'].map((id, i) => ({ id, starred: i < 3, available: true }))
  const entries = matches.slice(0, 5).flatMap((m) =>
    m.red.slice(0, 2).map((t, k) => ({
      id: `demo-${m.matchNumber}-${t}`, gameId: '__GAME__', matchNumber: String(m.matchNumber), teamNumber: String(t),
      scoutName: scouts[k].id, createdAt: now - (6 - m.matchNumber) * 8 * 60e3, values: {},
    })),
  )
  return { matches, rankings, eventTeams, scouts, entries }
}

;(async () => {
  const data = seed()
  const browser = await chromium.launch()
  const errors = []
  for (const theme of ['dark', 'light']) {
    for (const [vpName, viewport] of Object.entries(VIEWPORTS)) {
      const page = await browser.newPage({ viewport })
      page.on('pageerror', (e) => errors.push(`${theme}/${vpName}: ${e.message}`))
      await page.goto(url)
      await page.evaluate(({ d, theme }) => {
        localStorage.setItem('scouting-display-prefs', JSON.stringify({ state: { showNicknames: false, theme, accFRC: 'keet', accFTC: 'iris', teamName: 'Tamán Keet', teamNumber: 3933 }, version: 1 }))
        localStorage.setItem('scouting-event-store', JSON.stringify({ state: { tbaApiKey: 'demo', tbaEventKey: '2026demo', ftcSeason: 2026, ftcEventCode: '', teams: d.eventTeams, rankings: d.rankings, matches: d.matches, lastSyncedAt: Date.now(), scheduleError: null }, version: 0 }))
        localStorage.setItem('scouting-schedule-store', JSON.stringify({ state: { scouts: d.scouts, settings: { blockSize: 6, starredMaxConsecutive: 2 }, schedule: null, myId: 'Ana' }, version: 0 }))
      }, { d: data, theme })
      await page.reload()
      await page.waitForTimeout(800)

      // Partidos guardados de ejemplo (vía "Importar JSON", con el gameId real de la app).
      await page.locator('button:visible', { hasText: 'Partidos' }).first().click()
      // El juego activo: el último elegido en Ajustes o, si no, el de ejemplo.
      const fallback = (fs.readFileSync(path.join(__dirname, '../../../src/data/exampleGameConfig.ts'), 'utf8').match(/gameId:\s*'([^']+)'/) || [])[1]
      const gameId = (await page.evaluate(() => Object.entries(localStorage).find(([k]) => /active.*game|game.*active/i.test(k))?.[1])) || fallback
      if (gameId) {
        const file = path.join(out, '.demo-partidos.json')
        fs.writeFileSync(file, JSON.stringify(data.entries).replaceAll('__GAME__', gameId))
        await page.setInputFiles('input[type=file][accept="application/json"]', file)
        await page.waitForTimeout(300)
      }
      // Horario generado
      await page.locator('button:visible', { hasText: 'Horario' }).first().click()
      const gen = page.locator('button:visible', { hasText: 'Generar' })
      if (await gen.count()) await gen.first().click()

      for (const tab of TABS) {
        const btn = tab === 'Ajustes' ? page.locator('button:visible[aria-label="Ajustes"], button:visible:has-text("Ajustes")') : page.locator('button:visible', { hasText: tab })
        if (!(await btn.count())) continue
        await btn.first().click()
        await page.waitForTimeout(450)
        await page.screenshot({ path: path.join(out, `${vpName}-${theme}-${tab.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}.png`), fullPage: true })
      }
      await page.close()
    }
  }
  await browser.close()
  console.log(`Capturas en ${out}`)
  if (errors.length) console.log('Errores de página:\n' + errors.join('\n'))
})()
