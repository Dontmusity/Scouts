---
name: revision-diseno
description: Revisa y reordena el diseño web de la app de scouting Tamán Keet. Úsalo cuando pidan revisar el diseño, la UI, el layout o el orden de una pantalla, "que se vea mejor", "reordénalo", "revisa cómo se ve", o antes de publicar un cambio visual. Toma capturas reales de cada pestaña en teléfono y compu, las evalúa contra la identidad visual y las reglas de uso en la arena, y aplica los cambios priorizados.
---

# Revisión y reorden de diseño — Tamán Keet Scouting

App React + Tailwind v4 (PWA offline). La usan scouts **parados en la arena, con el teléfono en una mano, prisa y mala señal**. Todo juicio de diseño parte de ahí: primero que funcione rápido con el pulgar, luego que se vea de la marca.

## 1. Capturar antes de opinar

Nunca revises el diseño leyendo solo el código. Compila y toma capturas reales:

```bash
npx vite build && (npx vite preview --port 4173 >/dev/null 2>&1 &) && sleep 3
node .claude/skills/revision-diseno/capturas.cjs <carpeta-de-salida>
```

`capturas.cjs` carga datos de ejemplo (evento, cronograma, scouts, horario generado, partidos guardados) y fotografía **cada pestaña** en teléfono (390×844), iPad (820×1180) y compu (1280×860), en tema oscuro y claro. Mira cada imagen con Read. Al terminar: `pkill -f "vite preview"`.

## 2. Qué revisar (en este orden de prioridad)

### A. Uso en la arena (bloqueante)
- Lo que se usa **durante el partido** está arriba y a la vista sin scroll en el teléfono: # partido, # equipo, alianza, cronómetro, fase actual, Guardar.
- Objetivos táctiles ≥ 44 px (botones principales ≥ 56 px). Nada importante pegado al borde inferior donde choca con la barra de navegación.
- Una acción primaria por pantalla, en `bg-acc`. Las demás son secundarias (`bg-n27` o borde `border-n33`).
- Ningún texto informativo por debajo de 12 px; los números de equipo/partido en `font-mono` y grandes.
- Sin scroll horizontal a 390 px; nada se corta ni se encima.
- Estados vacíos, cargando y error con mensaje claro de qué hacer después.

### B. Orden y jerarquía
- Orden de cada pantalla = orden en que el usuario lo necesita: **lo personal y lo inmediato primero** (mi turno, el siguiente partido), luego lo general (cronograma completo, rankings), y al final configuración/admin.
- Herramientas de admin o de uso raro (importar/exportar, ajustes de generación) van colapsadas o al final.
- Cada sección tiene un título `h2` corto; no más de 3 niveles de jerarquía visual.
- Agrupa lo relacionado en una tarjeta (`rounded-[18px] bg-n215 p-[18px]`); no mezcles dos tareas en una tarjeta.
- La navegación inferior del teléfono (≤ 6 pestañas) sigue el flujo del día: Scouting → Partidos → Pit → Eventos → Horario → Análisis.

### C. Identidad visual (manual de Tamán Keet)
- **Paleta:** Azul TamanKeet `#0B379B` (marca, bandas), Baby Blue `#41AEF4` (acento en oscuro), Iris `#4F58CB` (FTC / secundario), Blanco. Usa siempre los tokens (`bg-brand`, `bg-acc`, `text-acc-t`, `bg-n215`…), nunca hex sueltos en componentes.
- Rojo/azul de alianza (`bg-bad-t`, `bg-blu-t`) solo para alianzas, nunca como decoración.
- **Tipografía:** títulos `h1`/`h2` en Grenze Gotisch (sustituto de Obra Letra, ya global); etiquetas en mayúsculas con `.tk-label` (Michroma, sustituto de Bank Gothic) — solo textos cortos, nunca párrafos ni la navegación; cuerpo en Archivo; números en JetBrains Mono.
- **Ilustraciones:** dibujo de línea blanca (estrellas, planetas, robot mascota, cohete, telescopio). Fondo `.tk-space` muy tenue; la mascota (`<Mascot kind=…>` de `src/components/brand.tsx`) solo en estados vacíos o pantallas de éxito, nunca compitiendo con datos.
- Logo estrella en encabezado; logo neón (`.tk-neon`) solo en espacios de marca grandes.
- Nada de emojis como íconos: usa Phosphor (`@phosphor-icons/react`) o las piezas de `brand.tsx` (p. ej. `<Sparkle>` para comprometidos).

### D. Consistencia
- Mismos radios (12–18 px), mismos espaciados (`gap-2`/`gap-3`/`gap-5`), mismos tamaños de botón entre pantallas.
- Textos en español, tono directo, sin jerga técnica para el scout.
- Tema claro y oscuro con el mismo contraste (AA: 4.5:1 en texto normal).

## 3. Entregar la revisión

Antes de tocar código, resume los hallazgos en una tabla corta, de más a menos grave:

| # | Pantalla | Problema | Por qué importa en la arena | Cambio propuesto |

Luego **aplica** los cambios que sean claros mejoras (orden de secciones, jerarquía, tamaños, consistencia, tokens). Pregunta antes de cambios grandes de flujo o de quitar funciones. No cambies lógica ni datos: solo presentación y orden.

## 4. Verificar
- `npx tsc -b` y `npx vite build` sin errores.
- Vuelve a correr `capturas.cjs` y compara antes/después mirando las imágenes.
- Reporta qué cambió, qué quedó pendiente y cualquier cosa que no pudiste verificar.
