# Tareas — HU-4.03 Mejorar el comportamiento responsivo de Monitor y Editor de mapas

> **Ticket:** [MAP-338](https://matiasmv2005.atlassian.net/browse/MAP-338) · **Rama:** `feat/GatoCoder282/HU-4.03-mejorar-el-comportamiento-responsivo-de-monitor-y-editor-de-mapas`

## Checklist de ejecución

- [x] **T1.** Renombrar rama según `ticket-delivery` y crear documentación Spec-Driven (`spec.md`, `plan.md`, `tasks.md`).
- [x] **T2.** Mejorar `KonvaMapEngine` (`libs/map-engine`): pinch-to-zoom y pan con 2 dedos, zoom con rueda, preservación de cámara y selección al redimensionar, margen adaptativo y anclas táctiles en `pointer: coarse`, más pruebas en `konva-map-engine.spec.ts`.
- [x] **T3.** Ajustar `StaffShell` (`staff-shell.scss`) para topbar compacta y padding seguro en `360–430 px`.
- [x] **T4.** Mejorar responsividad de Monitor (`space-monitor.{html,ts,scss}`, `space-monitor-panel.scss`, `quick-reservation.scss`) y añadir pruebas unitarias (`space-monitor.spec.ts`).
- [x] **T5.** Migrar Editor de mapas a container queries, añadir paneles plegables no destructivos en móvil/tablet, corregir `togglePreview()` / encuadre post-render, pulir subpaneles (`layout-style.ts`, `element-library.scss`, `element-properties-card.ts`, `establishment-structure.ts`, `piso-form.ts`, `sector-form.ts`), actualizar i18n (`es`, `en`, `ja`) y añadir pruebas unitarias (`map-editor-page.spec.ts`).
- [x] **T6.** Crear suite E2E Playwright `apps/e2e/tests/console/map-responsive.spec.ts` cubriendo móvil (`360–430 px`), tablet (`768–1024 px`) y escritorio (`1280 px+`), cambios de orientación/tamaño sin pérdida de datos y evidencia visual por viewport.
- [x] **T7.** Ejecutar verificación (`pnpm fe:test`, `pnpm exec ng build console`, `pnpm check`, auditoría visual Chromium por viewport) y registrar resultados y evidencia en las notas de ejecución.
- [ ] **T8.** Ejecutar `map-responsive.spec.ts` contra el stack completo (`pnpm dev` / CI del PR) y adjuntar la captura de checks en verde y las capturas por viewport al Pull Request (`ticket-delivery`).

## Notas de ejecución

- **2026-12-07 — Rama y specs:** Rama renombrada a `feat/GatoCoder282/HU-4.03-mejorar-el-comportamiento-responsivo-de-monitor-y-editor-de-mapas`. Creados `spec.md`, `plan.md` y `tasks.md`.
- **2026-12-07 — Motor de mapas (`KonvaMapEngine`):**
  - Añadido soporte multi-touch (pinch-to-zoom + pan con 2 punteros táctiles) y zoom con rueda en `setupViewport()`, con `touch-action: none` gestionado en ciclo `mount`/`destroy`.
  - Mejorado `setupResizeObserver()` para preservar el centro del modelo y refrescar `Transformer`/`sectorTransformer` cuando el usuario hizo zoom manual (`!fitted`), y re-encuadrar cuando `fitted === true`.
  - Añadido margen compacto (`24 px`) cuando `stage.width() < 380` para aprovechar el ancho móvil sin alterar precisión numérica en `400×300`, y anclas `anchorSize: 18` en `(pointer: coarse)`.
  - `pnpm exec ng test libs --no-watch --include "**/konva-map-engine.spec.ts"`: **11/11 pruebas en verde**.
- **2026-12-07 — Presupuesto SCSS del Editor (`angular.json`):**
  - Durante el primer `ng build console`, `map-editor-page.scss` alcanzó `14.22 kB` superando el límite de error de `12.00 kB`. Se extrajeron las reglas responsivas y de paneles plegables a `map-editor-page-responsive.scss` usando `styleUrls` (mismo patrón que `space-monitor.ts`), quedando ambos archivos dentro del presupuesto (`11.21 kB` y `< 4 kB`).
- **2026-12-08 — Verificación visual en Chromium (`dist/console/browser`):**
  - Probados 13 estados/viewports (`360×800`, `390×844`, `844×390`, `768×1024`, `1024×768`, `1440×900`, pestaña Estilo en `360×800`) en Monitor y Editor: `0` errores de consola/página, `0` desbordamientos horizontales (`scrollWidth === innerWidth` en los 13 casos), dimensiones de canvas válidas en todos los casos y borrador de coordenada (`X=365`) preservado tras 6 redimensionados/rotaciones.
  - Al revisar las capturas en móvil del Editor se ajustó `.toolbar .switcher` (`flex: 1 1 14rem`) para que el botón de plegar Estructura comparta la primera fila del toolbar con `Estructura / Agregar elemento` y libere altura para el canvas.
- **2026-12-08 — Comandos ejecutados y resultado:**
  - `pnpm api:gen`: ✔ cliente TypeScript regenerado.
  - `pnpm exec ng test libs --no-watch --include "**/konva-map-engine.spec.ts"`: ✔ 11/11 passed.
  - `pnpm exec ng test console --no-watch --include "**/space-monitor.spec.ts" --include "**/map-editor-page.spec.ts" --include "**/staff-shell.spec.ts" --include "**/strings.spec.ts"`: ✔ 36/36 passed.
  - `pnpm --filter @mapit/e2e exec tsc --noEmit`: ✔ sin errores.
  - `pnpm check`: ✔ **Todo en verde** (formato Prettier, ESLint `--max-warnings=0`, TypeScript `console` + `public-web`, Vitest `console` + `public-web` + `libs`, builds de producción `console` + `public-web`, contrato API y backend Gradle build + tests + ArchUnit).
- **2026-12-08 — Fix de fallos E2E en CI (Playwright):**
  - `public-web/availability.spec.ts`: `PublicMap` usa `KonvaMapEngine` en modo 1:1 dentro de `.map-scroll` sin activar cámara (`fitToViewport`). Cuando `.map-host` ajustaba su ancho inicial al del sector (`500 px`), `setupResizeObserver()` desplazaba `elementsLayer` con `(width - prevWidth) / 2` y capturaba `wheel`/`touch-action: none`. Se restringió el re-centrado en resize, el zoom con rueda y el pinch-zoom a cuando el modo cámara está activo (`cameraActive`), manteniendo 1:1 y scroll nativo en `PublicMap`.
  - `console/map-responsive.spec.ts`: `BAR` es reservable en `TYPE_DEFAULTS` y nace en estado `AVAILABLE`, por lo que el sector del test tiene `2` elementos disponibles (`Mesa 06` + `BAR`). Se corrigió la aserción `monitor-count-AVAILABLE` de `'1'` a `'2'`.
- **Pendiente para cierre de PR (`ticket-delivery`):**
  - Correr `pnpm --filter @mapit/e2e exec playwright test --project=console tests/console/map-responsive.spec.ts` (y `--project=console-tablet`) contra stack levantado o en CI del PR, y adjuntar en el PR las capturas por viewport + captura de checks en verde.
