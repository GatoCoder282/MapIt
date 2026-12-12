# SDD ledger — plan: docs/superpowers/plans/2026-12-09-mapa-publico-fiel.md

Spec: docs/superpowers/specs/2026-12-09-mapa-publico-fiel-design.md

## Rulings de arranque

- Ruling: **sin worktree** — el trabajo pendiente del usuario (HU-5.01) vive en este árbol y la
  entrega es de la misma rama; un worktree partiría el trabajo en dos. Coste si falla: no hay
  aislamiento de cambios ajenos; mitigado con no tocar archivos ajenos al plan.
- Ruling: **sin commits por tarea** — el árbol tiene cambios sin commitear del usuario; meter
  commits intermedios los mezclaría con su commit pendiente. Coste si falla: no queda historial
  por tarea; se compensa reportando la lista exacta de archivos tocados.
- Pre-flight Task 4 → Task 6: `withElementFinish(element, finish?)` y
  `normalizeLayoutStyle(source?)` se crean en `libs/map-engine` y `publicMapLayout` los consume.
- Pre-flight Task 5 → Task 8: la vista ampliada reutiliza el mismo render; depende de que el
  adaptador pinte mobiliario y estado con `availability`.
- Pre-flight Task 1 → Task 2: `PublicMapSector.appearance` en el contrato; el backend proyecta el
  mismo shape.
- Pre-flight Task 3 ↔ Task 7: topic `/topic/establishments/{establishmentId}/availability` y
  payload `{"eventType":"availability.changed.v1","establishmentId":"<uuid>"}` en ambos lados.
- Task 4: complete (sin commits por ruling de arranque; tests: `pnpm exec ng test libs --no-watch --include "**/layout-style.spec.ts"` → 2/2, `pnpm exec ng test console --no-watch --include "**/space-monitor-store.spec.ts"` → 10/10).
- Task 5: complete (sin commits por ruling de arranque; tests: `pnpm exec ng test libs --no-watch --include "**/konva-map-engine.spec.ts"` → 12/12).
- Task 6: complete (sin commits por ruling de arranque; tests: `pnpm exec ng test public-web --no-watch --include "**/public-map-layout.spec.ts"` → 9/9).
- Task 1: complete (sin commits por ruling de arranque; tests: `pnpm api:lint` → PASS, `pnpm api:gen` → cliente generado con `PublicMapSector.appearance`).
- Task 2: complete (sin commits por ruling de arranque; tests: test focalizado de `PublicAvailabilityIntegrationTest` → PASS).
- Task 3: Ruling: reutilizar `PublicReservationAccessService.publicEstablishment` en vez de crear
  `PublicEstablishmentDirectory` + adaptador JDBC — ya resuelve tenant activo y establecimiento vivo
  bajo RLS y evita duplicar el mismo resolver — el interceptor queda acoplado al servicio de
  aplicación, pero bootstrap es el composition root y ambos módulos ya se conocen allí.
- Task 3: Ruling: enviar el payload público como texto JSON — conserva el objeto en el cable y usa
  el mismo conversor `text/plain` que los eventos existentes; un `Map` salía como
  `application/json` y el cliente STOMP de prueba no lo entregaba — si el protocolo acepta JSON
  binario, migrar ambos lados a un conversor común.
- Task 3: complete (sin commits por ruling de arranque; tests: `:shared-kernel:test`
  `PublicAvailabilityTopicTest` → 1/1, `:modules:operations:operations-infrastructure:test`
  `RealtimeOutboxLoggingTest` → 6/6, `:bootstrap:test` `RealtimeStompInterceptorTest` +
  `PublicAvailabilityStompTest` + `PublicPaymentStompTest` +
  `NotificationStompSecurityTest` → PASS; Spotless de los tres módulos → PASS).
- Task 7: complete (sin commits por ruling de arranque; tests: `pnpm exec ng test public-web
--no-watch --include "**/availability-store.spec.ts" --include
"**/public-availability-realtime.spec.ts"` → 27/27).
- Task 8: complete (sin commits por ruling de arranque; tests: `pnpm exec ng test public-web
--no-watch --include "**/public-map.spec.ts"` → 4/4; `pnpm exec ng build public-web` → OK,
  initial total 554.00 kB, solo warnings de presupuesto preexistentes).
- Task 9: Ruling: el E2E valida la geometría leyendo píxeles del canvas de Konva (trazo
  verde `#059669` / ámbar `#d97706` y suelo `#312e81`) en vez de acoplarse a `Konva.stages`,
  que no es accesible desde Playwright sin exponer el dev server. El encuadre se replica en el
  test con la fórmula del adaptador: `min((lado-52)/520, (alto-52)/360, 1.35)`.
- Task 9: Ruling: el mapa público usa el modo operativo del motor
  (`setOperationalDisplay(true)`) y `fitToViewport()`, igual que el monitor de la consola:
  acabado del suelo/mobiliario, marcador de estado y etiqueta en píldora. Por eso el
  adaptador conserva el trazo de disponibilidad aunque haya `operational-art` — sin él, una
  mesa reservada perdía todo indicador ámbar.
- Task 9: complete (sin commits por ruling de arranque; `docs/api/public-availability-events.md`;
  E2E `public-map.spec.ts` → `public-web` 1/1 y `public-web-mobile` 1/1; `pnpm api:lint` → PASS;
  `pnpm --filter @mapit/e2e typecheck` → PASS).
- Follow-up UI (pedido del usuario): mapa público grande y con controles como el monitor —
  `--public-map-height`, `fitToViewport`, zoom/fit/pan y superficie lavanda sin rejilla;
  tests `public-map.spec.ts` → 5/5, `konva-map-engine.spec.ts` → 14/14.
- Corrección: `normalizeLayoutStyle` descartaba los booleanos `showName`, `showCapacity` y
  `chairArms` (los trataba como number/string). Lo detectó `map-editor-store.spec.ts` (estilo
  con `showName: false`); se validan como boolean y se cubre en `layout-style.spec.ts`.
