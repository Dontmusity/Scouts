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

## 1b. Mirar el diseño visual de la marca y compararlo

El diseño se acomoda **según la identidad visual**, no según gusto genérico. Antes de juzgar, mira las referencias del manual de Tamán Keet en `referencias/` (con Read):

| Archivo | Qué enseña |
|---|---|
| `01-portada.webp` | El "feel" general: azul profundo con degradado radial claro al centro, logo neón con brillo, doodles blancos de línea alrededor |
| `02-paleta.webp` | Los 4 colores oficiales y su proporción: el azul domina, el blanco es línea/texto, Baby Blue e Iris son acentos |
| `03-tipografia.webp` | Títulos con Obra Letra (gótica moderna, en la app: Grenze Gotisch); textos técnicos en mayúsculas espaciadas tipo Bank Gothic (Michroma) |
| `04-logo-principal.webp` / `05-logo-tk.webp` | Logos y variaciones; neón sobre negro/azul, línea sobre claros |
| `06-ilustracion.webp`, `07-patron.webp`, `08-stickers.webp` | Estilo de ilustración: trazo blanco a mano, estrellas, planetas, robot mascota, cohete |
| `09-banner.webp` | Composición de marca: bloque azul sólido, logo a la izquierda, separador de doble línea, nombre en Obra Letra |

Luego pon cada captura clave junto a las referencias y saca su paleta:

```bash
python3 .claude/skills/revision-diseno/comparar.py <captura.png> <comparacion.png> [referencia ...]
```

Mira la imagen resultante y la lista de colores. Pregúntate, pantalla por pantalla:
- **Proporción de color:** ¿domina el azul de la marca como en la portada y la paleta, o la pantalla se ve gris/negra genérica? En tema oscuro el fondo puede ser casi negro, pero las superficies de marca (bandas, encabezados de sección, tarjetas destacadas) deben leerse azules. Ningún color dominante debería quedar lejos (d > 80) de un color de la marca, salvo los neutros de fondo y el rojo/azul de alianza.
- **Composición:** ¿hay bloques azules sólidos con logo y separadores de doble línea como en el banner, o todo es la misma tarjeta repetida? Los momentos importantes (siguiente partido, mi turno, guardado) merecen una composición de marca.
- **Tipografía:** ¿los títulos tienen la presencia de Obra Letra del manual (grandes, con peso) y las etiquetas técnicas el aire de Bank Gothic? ¿Se abusa de alguna?
- **Ilustración y brillo:** ¿se siente el "espacio" de la portada (doodles tenues, degradado, brillo neón en el logo) sin tapar datos? ¿Hay pantallas que se ven vacías o frías que podrían llevar la mascota o un degradado?

Cada diferencia relevante entre la captura y la referencia es un hallazgo de la sección C, y el arreglo es **acomodar la app hacia la referencia** (colores, composición, tipografía, ilustración), siempre sin romper las reglas de uso en la arena de la sección A, que mandan sobre la estética.

## 2. Qué revisar (en este orden de prioridad)

### A. Uso en la arena (bloqueante)
- Lo que se usa **durante el partido** está arriba y a la vista sin scroll en el teléfono: # partido, # equipo, alianza, cronómetro, fase actual, Guardar.
- Objetivos táctiles ≥ 44 px (botones principales ≥ 56 px). Nada importante pegado al borde inferior donde choca con la barra de navegación.
- Una acción primaria por pantalla, en `bg-acc`. Las demás son secundarias (`bg-n27` o borde `border-n33`).
- Ningún texto informativo por debajo de 12 px; los números de equipo/partido en `font-mono` y grandes.
- Sin scroll horizontal a 390 px; nada se corta ni se encima.
- Estados vacíos, cargando y error con mensaje claro de qué hacer después.

### A2. Nada a medio terminar (bloqueante)
- Ningún recuadro de relleno ("mascota del equipo", "logo aquí", "Lorem…", "Próximamente", "TODO").
- Ninguna ilustración recortada o con trazos sueltos de otra figura: cada mascota/planeta/logo se ve completo. Si una se ve cortada, vuelve a extraerla entera.
- Ningún texto genérico en lugar de un dato ("Equipo" sin nombre, "—" donde debería haber algo): si falta el dato, no se muestra o se explica por qué falta.
- Ningún emoji como ícono ni opciones con nombres viejos (p. ej. "Azul Tec" ya es "Azul TK").

### B. Orden y jerarquía
- Orden de cada pantalla = orden en que el usuario lo necesita: **lo personal y lo inmediato primero** (mi turno, el siguiente partido), luego lo general (cronograma completo, rankings), y al final configuración/admin.
- Herramientas de admin o de uso raro (importar/exportar, ajustes de generación) van colapsadas o al final.
- Cada sección tiene un título `h2` corto; no más de 3 niveles de jerarquía visual.
- Agrupa lo relacionado en una tarjeta (`rounded-[18px] bg-n215 p-[18px]`); no mezcles dos tareas en una tarjeta.
- La navegación inferior del teléfono (≤ 6 pestañas) sigue el flujo del día: Scouting → Partidos → Pit → Eventos → Horario → Análisis.

### C. Identidad visual (manual de Tamán Keet)
- **Paleta:** Azul TamanKeet `#0B379B` (marca, bandas), Baby Blue `#41AEF4` (acento en oscuro), Iris `#4F58CB` (FTC / secundario), Blanco. Usa siempre los tokens (`bg-brand`, `bg-acc`, `text-acc-t`, `bg-n215`…), nunca hex sueltos en componentes.
- Rojo/azul de alianza (`bg-bad-t`, `bg-blu-t`) solo para alianzas, nunca como decoración.
- **Tipografía (elegida por Nova, Pulgar y Marcador tras ver una muestra real):** títulos `h1`/`h2` en Grenze Gotisch (linaje de Obra Letra; h1 28/32, h2 22 en 700; nunca siglas ni tablas en gótica); etiquetas `.tk-label` en Michroma (eco de Bank Gothic), **solo letras** y máx. 3 palabras — horas y números al lado en mono; cuerpo en Atkinson Hyperlegible Next (distingue I/l/1 al sol); números en JetBrains Mono, siempre tabulares. Escala: 12 / 14 / 16–17 / 22 / 32 / 44, nada por debajo de 12 px.
- **Ilustraciones:** dibujo de línea blanca (estrellas, planetas, robot mascota, cohete, telescopio). Fondo `.tk-space` muy tenue; la mascota (`<Mascot kind=…>` de `src/components/brand.tsx`) solo en estados vacíos o pantallas de éxito, nunca compitiendo con datos.
- Logo estrella en encabezado; logo neón (`.tk-neon`) solo en espacios de marca grandes.
- Nada de emojis como íconos: usa Phosphor (`@phosphor-icons/react`) o las piezas de `brand.tsx` (p. ej. `<Sparkle>` para comprometidos).

### C2. Acuerdos del equipo de diseño
- Scouting en teléfono: marcador fijo arriba (banda de marca de 56 px: logo · doble línea · P# · equipo · alianza · reloj) y barra fija abajo con fase ◀ ▶ y **Guardar siempre visible** en `bg-acc`, que dice qué falta y pasa a verde 600 ms al confirmar. El partido en curso se guarda como borrador.
- Una sola banda de marca por pantalla: la tarjeta "Tu siguiente" / "Nuestro siguiente partido". Dentro de listas, solo contorno + chip "SIGUE"/"AHORA" de 12 px; un solo "AHORA" con reloj compartido (`useNow`).
- "Mi equipo" siempre con `ring-2 ring-acc` en el número y fila con `border-l-[3px] border-acc`; nunca subrayado. Chips de alianza con relleno `-t` + borde de 2 px.
- Estados honestos: hora real (fg) / estimada ≈ (warn) / oficial (n75); jugado con fondo `bg-n165` y marcador, nunca `opacity`; sin datos = estado vacío con instrucción, nunca barras en 0.
- Movimiento solo al cambiar de estado, una vez, ≤ 800 ms, nunca en bucle sobre datos, y todo dentro de `prefers-reduced-motion: no-preference`.
- Solo dos acentos: Azul TK (FRC) e Iris (FTC). Verde y ámbar solo como estado, nunca como superficie de acción.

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
