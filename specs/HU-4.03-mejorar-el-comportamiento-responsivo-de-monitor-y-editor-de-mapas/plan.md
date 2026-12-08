# Plan — HU-4.03 Mejorar el comportamiento responsivo de Monitor y Editor de mapas

> **Ticket:** [MAP-338](https://matiasmv2005.atlassian.net/browse/MAP-338) · **Especificación:** [spec.md](spec.md) · **Fecha:** 2026-12-07.

## 1. Estrategia técnica por módulo

### 1.1 Motor de mapas (`libs/map-engine`)

- **`konva-map-engine.ts`:**
  - Extender `setupViewport()` con seguimiento de punteros activos (`Map<number, Point>`) para soportar **pinch-to-zoom** y **pan con dos dedos** en dispositivos táctiles, manteniendo el pan de un dedo en modo pan (`setPanning(true)`).
  - Añadir soporte de zoom con rueda (`wheel` con `{ passive: false }`) centrado en la posición del cursor mediante `zoomAt()`.
  - Configurar `touch-action: none` en `hostElement` mientras está montado el motor para impedir que el navegador intercepte pinch-zoom o arrastre táctil de elementos en el plano.
  - Mejorar `setupResizeObserver()`: guardar las dimensiones previas del stage; si `this.fitted` es `true`, re-encuadrar con `fitToViewport()`; si `this.fitted` es `false`, re-centrar la cámara por la mitad del delta de tamaño y llamar `transformer?.forceUpdate()`, `sectorTransformer?.forceUpdate()` y `batchDraw()`, preservando selección y zoom.
  - Adaptar el margen de `fitToViewport()` en contenedores pequeños (`< 420 px` → `24 px`) y aumentar el tamaño de anclas del `Transformer` cuando `matchMedia('(pointer: coarse)')` es verdadero (`anchorSize: 18`, `anchorCornerRadius: 9`, `rotateAnchorOffset: 28`).

### 1.2 Chrome de la consola (`apps/console/src/app/layout`)

- **`staff-shell.scss`:**
  - Compactar padding y separación de `.topbar` en `<= 860px` y `<= 480px` para garantizar margen suficiente en `360 px`.
  - Unificar padding horizontal de `.content` en móvil para vistas de mapa (`map-workspace` y `:has(> mapit-space-monitor)`) evitando saltos y pérdida de área útil.

### 1.3 Monitor (`/map` — `apps/console/src/app/features/operations`)

- **`space-monitor.scss` y `space-monitor-panel.scss`:**
  - Mantener container queries (`@container`) en `:host`, con punto de corte claro (`< 52rem` apilado, `< 30rem` móvil compacto).
  - Conservar el panel de opciones apilado debajo del canvas en modo compacto (compatible con `map.spec.ts`), usando `height: auto` en el panel apilado para eliminar doble scroll vertical.
  - Compactar cabecera, filtros y tarjetas de resumen de estado en móvil para priorizar la visibilidad del canvas; arreglar `.panel-tabs` en `< 30rem` eliminando la colisión de iconos/texto en `.quick-open`.
  - Garantizar padding seguro en `.notice` para que estados de carga/vacío/error no se solapen con `.map-actions` ni `.panel-toggle`.
- **`space-monitor.ts`:**
  - Clamping real en `inspectKey()` usando las dimensiones actuales de `host` para evitar recortes de `.element-preview` en `360 px`.
  - Scroll suave (`scrollIntoView({ block: 'nearest' })` respetando `prefers-reduced-motion`) cuando el usuario abre el panel apilado en móvil/tablet.
- **`quick-reservation.scss`:**
  - Añadir `flex-wrap: wrap` en `.availability` y `min-width: 0` en `.phone-control` y apilar `.form-actions` en contenedores muy estrechos (`< 18rem`).

### 1.4 Editor de mapas y Estructura (`apps/console/src/app/features/map-editor` + `core/establishment-structure`)

- **`map-editor-page.{html,ts,scss}`:**
  - Migrar los breakpoints de layout del editor a **container queries** (`container-type: inline-size` en `:host`):
    - `>= 68rem`: 3 columnas (`Estructura | Canvas >= 24rem | Propiedades`), con soporte de plegado opcional de paneles laterales.
    - `46rem–68rem`: 2 columnas (`Estructura | Canvas`) + `Propiedades` debajo a ancho completo plegable.
    - `< 46rem` (móvil): `Canvas + Toolbar` primero (cuando hay piso seleccionado) y paneles de **Estructura/Elementos** y **Propiedades** plegables mediante controles accesibles (`aria-expanded`, `aria-controls`).
  - Mantener montados en el DOM los paneles plegables de Estructura/Biblioteca y Propiedades para que cambiar tamaño/orientación o plegar paneles nunca destruya `ElementPropertiesCardComponent` ni pierda selecciones o borradores sin guardar.
  - Ejecutar `port.fitToViewport()` en `afterNextRender` tras alternar vista previa o plegar/expandir paneles para que el canvas recalcule con las dimensiones definitivas del DOM.
  - Garantizar `min-height` mínimo en `.canvas-container` y objetivos táctiles adecuados en toolbar y acciones del header.
- **`layout-style.ts`:** corregir `.preset-grid` a 2 columnas en `<= 19rem` y apilar `.style-row` en contenedores angostos.
- **`element-library.scss`:** container queries para aprovechar ancho completo en tablet/móvil (2 columnas de categorías y rejilla auto-fill de modelos).
- **`element-properties-card.ts`:** `flex-wrap: wrap` seguro en `.chips` y objetivos táctiles cómodos.
- **`establishment-structure.ts`, `piso-form.ts`, `sector-form.ts`:** `box-sizing: border-box` en inputs, `flex-wrap: wrap` en `.form-actions` y `.tabs`, y altura táctil consistente.
- **`strings.ts`, `strings.en.ts`, `strings.ja.ts`:** nuevas claves i18n sincronizadas para controles plegables del editor.

## 2. Patrones de diseño aplicados

Según el catálogo [docs/architecture/design-patterns.md](../../docs/architecture/design-patterns.md):

| Patrón                                                                 | Dónde se aplica                                               | Por qué aquí                                                                                                                                                                        | Alternativa descartada                                                                                                                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Adapter (Ports & Adapters)**                                         | `MapEnginePort` / `KonvaMapEngine` (`libs/map-engine`)        | Encapsula gestos táctiles (pinch-to-zoom, pan), rueda, `ResizeObserver` y anclas táctiles dentro del adaptador Konva sin acoplar `SpaceMonitor` ni `MapEditorPage` a APIs de Konva. | Manipular nodos Konva o eventos internos del stage directamente desde los componentes Angular de `apps/console` (violaría ADR-0006 y las reglas ESLint de límites).                       |
| **Sin patrón extra (CSS Container Queries + Angular Signals locales)** | Layouts y estado plegable en `SpaceMonitor` y `MapEditorPage` | La responsividad y el estado visual de paneles plegables se resuelven de forma declarativa con `@container` y señales locales MVVM sin complejidad accidental ni sobreingeniería.   | Crear un servicio global de breakpoints (`ResizeService` singleton) acoplado a `window.innerWidth`, que ignora el ancho real del contenedor cuando el sidebar está expandido o contraído. |

## 3. Contrato y datos

No se modifican endpoints OpenAPI, migraciones Flyway ni `docs/db/mapit.dbml`.

## 4. Plan de verificación

1. Unitarios en Vitest (`konva-map-engine.spec.ts`, `space-monitor.spec.ts`, `map-editor-page.spec.ts`, `staff-shell.spec.ts`, `strings.spec.ts` y `pnpm fe:test`).
2. Compilación de producción y checks completos (`pnpm exec ng build console`, `pnpm check`).
3. Suite Playwright de regresión responsiva (`apps/e2e/tests/console/map-responsive.spec.ts`) más regresión de `map.spec.ts`, `distribution-editor.spec.ts`, `floor-editor.spec.ts` y `structure-panel.spec.ts` en `console` y `console-tablet`, con capturas por viewport (`360–430 px`, `768–1024 px`, `1280 px+`).
