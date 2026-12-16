# Mapa público fiel al mapa administrativo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El paso «Elegir espacio» del portal público renderiza el mismo plano configurado en Administración y sus estados de disponibilidad se actualizan en vivo.

**Architecture:** La proyección pública del mapa expone la misma apariencia de sector que ya consume la consola; consola y público comparten un único mapper de acabado en `libs/map-engine`. El adaptador Konva deja de omitir el mobiliario cuando el elemento trae `availability` y pinta el trazo con el color de estado. Un destino STOMP público, autorizado por slug de establecimiento, invalida el mapa del portal y el cliente reconsulta el endpoint (el estado lo calcula el backend). La vista ampliada es un segundo `mp-public-map` en un `<dialog>` nativo con motor de mapa por instancia y la misma selección del store.

**Tech Stack:** Angular 22 (zoneless, signals), Spring Boot 4 / Java 25, PostgreSQL 17, Konva (vía `MapEnginePort`), STOMP (`@stomp/stompjs`), OpenAPI → cliente Angular generado, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-mapa-publico-fiel-design.md`

## Global Constraints

- Contrato primero: `packages/api-contract/openapi.yaml` → `pnpm api:lint` → `pnpm api:gen` → implementar. Nunca editar `libs/api-client/src/lib/generated/`.
- No hay migración de esquema: `sector.appearance` ya existe (V48). `docs/db/mapit.dbml` no se toca.
- Módulos backend aislados: `reservations` **no** importa `spaces`. Lo compartido va a `shared-kernel` (`com.mapit.shared.spaces`).
- `public-web` es anónimo: nada de `@mapit/auth`; el tenant llega por el slug de la URL; nunca se exponen datos de clientes.
- `libs` no importan de `apps/`; `libs/map-engine` no depende de `@mapit/api-client` (tipos propios).
- La consola **no cambia de comportamiento**: los cambios del adaptador solo afectan a elementos con `availability`, que la consola nunca produce.
- Textos visibles en `apps/public-web/src/app/core/strings.ts` + catálogos `strings.en.ts` y `strings.ja.ts`.
- Kill switch `realtime.websocket`: sin flag no hay socket; el mapa sigue por HTTP.
- Bundle público ≤ 800 kB: no dependencias nuevas.
- Comandos de verificación: `pnpm fe:test` (console + public-web + libs), `pnpm be:test` (unit + ArchUnit; requiere Docker), `pnpm api:lint`, `pnpm exec ng build public-web`, `pnpm check` antes de cada push.

## Execution Order

`Task 1` → (`Task 2` ∥ `Task 4` + `Task 5`) → `Task 6` → (`Task 3` ∥ `Task 7`) → `Task 8` → `Task 9`

`Task 1` bloquea al backend porque el contrato va primero. `Task 4`/`Task 5` (libs) no dependen del
backend y pueden ir en paralelo con `Task 2`. `Task 6` necesita `Task 4` (mapper compartido).
`Task 7` y `Task 3` son independientes entre sí. `Task 8` necesita `Task 5` (el lienzo ampliado
muestra el mismo render) y `Task 6`. `Task 9` cierra.

## Review Focus

- Elemento sin nombre (`label` null) en la vista ampliada: debe mostrar el nombre canónico, nunca un UUID ni un id vacío.
- `appearance.elements` puede referenciar elementos ya borrados: el plano público no debe romper ni inventar estilos.
- Un evento de disponibilidad puede llegar mientras el portal está en otro sector/piso o con otra fecha: la reconsulta debe usar el intervalo vigente y no cambiar la selección actual.
- Reconnect del socket: tras reconectar, el mapa debe reflejar el estado real (reconsulta), no el anterior.
- Dos `mp-public-map` vivos a la vez (inline + ampliado): ninguno puede destruir el lienzo del otro.
- Establishment de otro tenant: un cliente público no puede suscribirse al canal de otro establecimiento.
- `availability` ausente (elemento sin disponibilidad calculada): el trazo neutro actual debe mantenerse.

---

### Task 1: Contrato — apariencia en la proyección pública

**Files:**

- Modify: `packages/api-contract/openapi.yaml` (schema `PublicMapSector`, línea ~6104)
- Reference: `packages/api-contract/openapi.yaml` (`SectorAppearance`, línea ~7909)

**Interfaces:**

- Consumes: schema `SectorAppearance` ya existente (`room` + `elements`).
- Produces: `PublicMapSector.appearance: SectorAppearance | null` en el cliente TS generado.

- [ ] **Step 1: Editar el contrato**

  En `PublicMapSector` añadir `appearance: { $ref: "#/components/schemas/SectorAppearance" }` a `properties` y `appearance` a la lista `required` (el schema ya admite `null`).

- [ ] **Step 2: Validar el contrato**

  Run: `pnpm api:lint`
  Expected: sin errores.

- [ ] **Step 3: Regenerar el cliente**

  Run: `pnpm api:gen`
  Expected: el cliente generado contiene `appearance` en `PublicMapSector`. **Comprobar el archivo generado**: `pnpm api:gen` puede salir con éxito sin escribir nada.

- [ ] **Step 4: Commit**

  ```bash
  git add packages/api-contract/openapi.yaml
  git commit -m "feat(api): expone la apariencia del sector en el mapa público"
  ```

---

### Task 2: Backend — `SectorAppearance` compartido y proyección pública

**Files:**

- Create: `apps/backend/shared-kernel/src/main/java/com/mapit/shared/spaces/SectorAppearance.java` (movido desde `apps/backend/modules/spaces/spaces-domain/src/main/java/com/mapit/spaces/domain/sector/SectorAppearance.java`, sin cambios de lógica)
- Create: `apps/backend/shared-kernel/src/test/java/com/mapit/shared/spaces/SectorAppearanceTest.java` (movido del test equivalente de `spaces-domain`)
- Delete: `apps/backend/modules/spaces/spaces-domain/src/main/java/com/mapit/spaces/domain/sector/SectorAppearance.java` y su test
- Modify: `apps/backend/modules/spaces/spaces-domain/src/main/java/com/mapit/spaces/domain/sector/Sector.java`
- Modify: `apps/backend/modules/spaces/spaces-application/src/main/java/com/mapit/spaces/application/layout/SaveSectorLayoutUseCase.java`
- Modify: `apps/backend/modules/spaces/spaces-infrastructure/src/main/java/com/mapit/spaces/infrastructure/sector/SectorAppearanceConverter.java`
- Modify: `apps/backend/modules/reservations/reservations-domain/src/main/java/com/mapit/reservations/domain/availability/PublicAvailabilityMap.java`
- Modify: `apps/backend/modules/reservations/reservations-infrastructure/src/main/java/com/mapit/reservations/infrastructure/availability/JdbcPublicAvailabilityMapRepository.java`
- Modify: `apps/backend/bootstrap/src/main/java/com/mapit/config/PublicSpatialJsonConfiguration.java`
- Test: `apps/backend/bootstrap/src/test/java/com/mapit/reservations/PublicAvailabilityIntegrationTest.java`

**Interfaces:**

- Consumes: `SectorAppearance.normalize(@Nullable Object) -> Map<String, Object>` (shared-kernel).
- Produces: `PublicAvailabilityMap.Sector(..., @Nullable Map<String, Object> appearance)`; la respuesta JSON incluye `sector.appearance` con la forma `SectorAppearance`.

- [ ] **Step 1: Mover `SectorAppearance` a shared-kernel**

  Copiar la clase y su test a `com.mapit.shared.spaces` con el mismo contenido; borrar los originales de `spaces-domain`; actualizar los imports en `Sector.java`, `SaveSectorLayoutUseCase.java` y `SectorAppearanceConverter.java`. `spaces-domain` **ya depende** de `shared-kernel` (`spaces-domain/build.gradle.kts:8`): no tocar el Gradle.

- [ ] **Step 2: Verificar que el módulo de espacios sigue verde**

  Run: `pnpm exec node tools/scripts/gradle.mjs :shared-kernel:test :modules:spaces:spaces-domain:test`
  Expected: PASS (el test movido corre ahora en `:shared-kernel:test`).

- [ ] **Step 3: Proyectar la apariencia**

  En `JdbcPublicAvailabilityMapRepository`, añadir `appearance` al `select` de `sector` y mapearla con `SectorAppearance.normalize(...)` (jsonb → `Object` con el `ObjectMapper` inyectado). Añadir `@Nullable Map<String, Object> appearance` al record `PublicAvailabilityMap.Sector`. En `PublicSpatialJsonConfiguration`, registrar el mixin `NullableFields` también para `PublicAvailabilityMap.Sector` (para que `appearance: null` se serialice y no se omita).

- [ ] **Step 4: Test de integración del payload público**

  En `PublicAvailabilityIntegrationTest`, guardar una apariencia de sector (jsonb) y afirmar que la respuesta pública incluye `sector.appearance.room.floorColor` y `sector.appearance.elements.<id>.variant`.

- [ ] **Step 5: Ejecutar el test**

  Run: `pnpm exec node tools/scripts/gradle.mjs :bootstrap:test --tests "com.mapit.reservations.PublicAvailabilityIntegrationTest"`
  Expected: PASS (requiere Docker).

- [ ] **Step 6: Commit**

  ```bash
  git add apps/backend
  git commit -m "feat(spaces): comparte la apariencia de sector y la expone en el mapa público"
  ```

---

### Task 3: Backend — canal público de disponibilidad en tiempo real

**Files:**

- Create: `apps/backend/shared-kernel/src/main/java/com/mapit/shared/realtime/PublicAvailabilityTopic.java`
- Create: `apps/backend/modules/reservations/reservations-domain/src/main/java/com/mapit/reservations/domain/availability/PublicEstablishmentDirectory.java`
- Create: `apps/backend/modules/reservations/reservations-infrastructure/src/main/java/com/mapit/reservations/infrastructure/availability/JdbcPublicEstablishmentDirectory.java`
- Modify: `apps/backend/bootstrap/src/main/java/com/mapit/config/RealtimeStompInterceptor.java`
- Modify: `apps/backend/modules/operations/operations-infrastructure/src/main/java/com/mapit/operations/infrastructure/realtime/RealtimeOutboxDispatcher.java`
- Test: `apps/backend/bootstrap/src/test/java/com/mapit/realtime/RealtimeStompInterceptorTest.java`
- Test: `apps/backend/bootstrap/src/test/java/com/mapit/config/PublicAvailabilityStompTest.java` (nuevo)

**Interfaces:**

- Consumes: `PublicEstablishmentDirectory.find(String tenantSlug, String establishmentSlug) -> Optional<UUID establishmentId>`.
- Produces: `PublicAvailabilityTopic.topic(UUID establishmentId) -> "/topic/establishments/{id}/availability"`; `PublicAvailabilityTopic.parse(String destination) -> Optional<UUID>`.
- Evento público publicado: `{"eventType":"availability.changed.v1","establishmentId":"<uuid>"}` (sin ids de reserva ni datos de clientes).

- [ ] **Step 1: Helper de destino y resolutor de establecimiento**

  `PublicAvailabilityTopic` en shared-kernel: `topic(UUID)` y `parse(String)` (solo acepta el sufijo `/availability`; `RealtimeDestination.parse` sigue sin reconocerlo → el staff no puede suscribirse). `PublicEstablishmentDirectory` (puerto en `reservations-domain`) con un adaptador JDBC que resuelve `tenant.slug` + `establishment.slug` → `establishment.id` de un establishment activo.

- [ ] **Step 2: Test unitario del interceptor**

  En `RealtimeStompInterceptorTest`: un CONNECT anónimo con cabeceras `tenantSlug` + `establishmentSlug` crea una sesión pública ligada a ese establecimiento; un SUBSCRIBE a `/topic/establishments/{otroId}/availability` se rechaza; un SUBSCRIBE al topic propio se acepta; un CONNECT con slugs inexistentes se rechaza.

- [ ] **Step 3: Implementar la sesión pública**

  En `RealtimeStompInterceptor`: rama de CONNECT sin `Authorization` ni `X-Reservation-Access` pero con `tenantSlug` + `establishmentSlug` → resolver el establecimiento, crear `PublicAvailabilityPrincipal(tenantSlug, establishmentSlug, establishmentId)` y registrar la sesión. En `authorizeSubscription`, permitir solo `PublicAvailabilityTopic.topic(principal.establishmentId())`. En `authorizeOutbound`, permitir ese mismo destino para la sesión pública.

- [ ] **Step 4: Publicar la invalidación pública**

  En `RealtimeOutboxDispatcher`: seleccionar también `event_type`; si es `reservation.created.v1`, `reservation.updated.v1` o `space-element.state.changed.v1`, publicar en `PublicAvailabilityTopic.topic(establishmentId)` un payload sanitizado `{"eventType":"availability.changed.v1","establishmentId":...}` (nunca `row.payload()`, que puede traer ids de reserva).

- [ ] **Step 5: Test de integración STOMP público**

  En `PublicAvailabilityStompTest` (nuevo, patrón de `PublicPaymentStompTest`): cliente anónimo con `tenantSlug`/`establishmentSlug` suscribe a su topic y recibe el evento al cambiar el estado de un elemento; el mismo cliente no puede suscribirse al topic de otro establecimiento.

- [ ] **Step 6: Ejecutar los tests**

  Run: `pnpm exec node tools/scripts/gradle.mjs :bootstrap:test --tests "com.mapit.realtime.RealtimeStompInterceptorTest" --tests "com.mapit.config.PublicAvailabilityStompTest"`
  Expected: PASS (requiere Docker).

- [ ] **Step 7: Commit**

  ```bash
  git add apps/backend
  git commit -m "feat(realtime): publica la disponibilidad en un canal STOMP anónimo"
  ```

---

### Task 4: `libs/map-engine` — mapper de acabado compartido

**Files:**

- Create: `libs/map-engine/src/lib/layout-style.ts`
- Create: `libs/map-engine/src/lib/layout-style.spec.ts`
- Modify: `libs/map-engine/src/index.ts`
- Modify: `apps/console/src/app/core/spatial-layout.ts`

**Interfaces:**

- Produces:
  - `interface ElementFinish { color?, variant?, preset?, boardColor?, boardMaterial?, boardEdge?, chairStyle?, chairArms?, showName?, showCapacity?, labelStyle?, labelPosition?, seatColor?, visualScale?, fillOpacity?, cornerRadius?, zoneBorder?, zoneBorderColor? }`
  - `interface LayoutStyle { room?: RoomAppearance; elements: Readonly<Record<string, ElementFinish>> }`
  - `DEFAULT_ROOM_APPEARANCE: RoomAppearance`
  - `normalizeLayoutStyle(source?: { room?: {...}; elements?: Record<string, ElementFinish> } | null): LayoutStyle`
  - `withElementFinish(element: SpaceElement, finish?: ElementFinish): SpaceElement`
- Consumes: `SpaceElement`, `RoomAppearance` del propio modelo.

- [ ] **Step 1: Test de la lib**

  En `layout-style.spec.ts`: `withElementFinish` copia color/variante/etiqueta a `attributes` (`finishColor`, `finishVariant`, `showMapName`, `showMapCapacity`, `mapLabelStyle`); `normalizeLayoutStyle` aplica `DEFAULT_ROOM_APPEARANCE` y descarta campos desconocidos.

- [ ] **Step 2: Implementar la lib**

  Crear `layout-style.ts` con la lógica tomada de `apps/console/src/app/core/spatial-layout.ts` (`withElementFinish`, `normalizeLayoutStyle`, `DEFAULT_ROOM_APPEARANCE`), con tipos propios (sin `@mapit/api-client`). Exportar desde `libs/map-engine/src/index.ts`.

- [ ] **Step 3: Verificar la lib**

  Run: `pnpm exec ng test libs --no-watch --include "**/layout-style.spec.ts"`
  Expected: PASS.

- [ ] **Step 4: Recortar el duplicado de la consola**

  En `apps/console/src/app/core/spatial-layout.ts`: eliminar `withElementFinish`, `normalizeLayoutStyle` y `DEFAULT_ROOM_APPEARANCE` locales; importarlos de `@mapit/map-engine`. `mapApiElementToLayoutElement` se queda en la consola (usa el cliente generado).

- [ ] **Step 5: Verificar la consola**

  Run: `pnpm exec ng test console --no-watch --include "**/space-monitor-store.spec.ts"`
  Expected: PASS.

- [ ] **Step 6: Commit**

  ```bash
  git add libs/map-engine apps/console/src/app/core/spatial-layout.ts
  git commit -m "refactor(map-engine): comparte el mapper de acabado del mapa"
  ```

---

### Task 5: `libs/map-engine` — el adaptador dibuja el plano y colorea el estado

**Files:**

- Modify: `libs/map-engine/src/lib/adapters/konva/konva-map-engine.ts`
- Modify: `libs/map-engine/src/lib/adapters/konva/konva-map-engine.spec.ts`

**Interfaces:**

- Consumes: `SpaceElement.availability?: SpaceAvailability` (ya presente en el modelo).
- Produces: sin API nueva; cambia solo el render.

- [ ] **Step 1: Tests del adaptador**

  En `konva-map-engine.spec.ts`: un elemento `TABLE` con `availability: 'AVAILABLE'` y `attributes.finishVariant` produce un nodo con mobiliario (no un rectángulo vacío); con `availability: 'RESERVED'` el trazo es el ámbar de `STATE_COLORS.RESERVED`; con `availability: 'UNAVAILABLE'` el trazo es el gris de `OUT_OF_SERVICE`; un elemento **sin** `availability` conserva el trazo neutro actual (consola).

- [ ] **Step 2: Implementar el render público**

  En `konva-map-engine.ts`: (a) en `syncFurnitureFallback`, no omitir el mobiliario cuando el elemento trae `availability` (solo `el.type !== 'TABLE'` sigue igual); (b) en `paintElement`, cuando `el.availability` está presente, usar `paintState(el)` para el trazo y el ancho de trazo de estado en lugar del trazo neutro de `AVAILABLE`.

- [ ] **Step 3: Ejecutar los tests**

  Run: `pnpm exec ng test libs --no-watch --include "**/konva-map-engine.spec.ts"`
  Expected: PASS.

- [ ] **Step 4: Commit**

  ```bash
  git add libs/map-engine
  git commit -m "fix(map-engine): dibuja el mobiliario y el estado en el mapa público"
  ```

---

### Task 6: `public-web` — el layout público usa la apariencia configurada

**Files:**

- Modify: `apps/public-web/src/app/features/availability/data/public-map-layout.ts`
- Modify: `apps/public-web/src/app/features/availability/data/public-map-layout.spec.ts`

**Interfaces:**

- Consumes: `withElementFinish`, `normalizeLayoutStyle` de `@mapit/map-engine`; `PublicMapSector.appearance`.
- Produces: `publicMapLayout(floor: PublicMapFloor, sector: PublicMapSector): MapLayout` con `layout.appearance` y `element.attributes` de acabado.

- [ ] **Step 1: Tests del mapper**

  En `public-map-layout.spec.ts`: con `sector.appearance.elements['space-a'] = { variant: 'oval', color: '#ff0000' }`, el elemento sale con `attributes.finishVariant === 'oval'` y `attributes.finishColor === '#ff0000'`; con `appearance.room.floorColor`, `layout.appearance.floorColor` coincide; `layout.vertical` sigue **sin definir**.

- [ ] **Step 2: Implementar el mapper**

  En `public-map-layout.ts`: normalizar `sector.appearance` con `normalizeLayoutStyle`, pasar `style.elements[element.id]` a `withElementFinish` por elemento y copiar `style.room` a `layout.appearance`.

- [ ] **Step 3: Ejecutar los tests**

  Run: `pnpm exec ng test public-web --no-watch --include "**/public-map-layout.spec.ts"`
  Expected: PASS.

- [ ] **Step 4: Commit**

  ```bash
  git add apps/public-web/src/app/features/availability/data
  git commit -m "feat(public-web): aplica la apariencia configurada al mapa público"
  ```

---

### Task 7: `public-web` — sincronización en tiempo real

**Files:**

- Create: `apps/public-web/src/app/features/availability/data/public-availability-realtime.ts`
- Create: `apps/public-web/src/app/features/availability/data/public-availability-realtime.spec.ts`
- Modify: `apps/public-web/src/app/features/availability/model/availability-store.ts`
- Modify: `apps/public-web/src/app/features/availability/model/availability-store.spec.ts`

**Interfaces:**

- Produces: `PublicAvailabilityRealtime.watch(scope: { tenantSlug: string; establishmentSlug: string; establishmentId: string }, onChange: () => void): () => void` — suscribe a `/topic/establishments/{establishmentId}/availability`, llama `onChange` al recibir un evento y al (re)conectar, respeta el kill switch `realtime.websocket`.
- Consumes: `PublicRuntimeConfig.wsUrl`, `FeatureFlagService.isEnabled('realtime.websocket')`, `PublicAvailabilityMap.establishmentId`.
- Store: `refreshAvailability(): Promise<void>` reconsulta el mapa del intervalo vigente conservando la selección si sigue siendo elegible.

- [ ] **Step 1: Tests del adaptador realtime**

  En `public-availability-realtime.spec.ts`: con la flag activa, al conectar se suscribe al topic del establecimiento; al recibir un frame `availability.changed.v1` se invoca `onChange`; con la flag inactiva no se abre socket; al destruirse se cierra el cliente.

- [ ] **Step 2: Implementar el adaptador**

  `public-availability-realtime.ts`: cliente STOMP propio (patrón de `features/payment/data/public-payment-api.ts`), `reconnectDelay: 2000`, cabeceras `tenantSlug`/`establishmentSlug`, suscripción al topic público de disponibilidad.

- [ ] **Step 3: Test del store**

  En `availability-store.spec.ts`: tras `refreshAvailability()` el mapa se reconsulta con el mismo intervalo, la respuesta se reemplaza y la selección se conserva si el espacio sigue `AVAILABLE`; si pasa a `RESERVED`, la selección se limpia y `canConfirm()` es `false`.

- [ ] **Step 4: Implementar la reconsulta**

  En `availability-store.ts`: `refreshAvailability()` reutiliza el intervalo y el ámbito actuales, vuelve a pedir el mapa y aplica la respuesta sin invalidar la selección; conectar el watcher realtime cuando la respuesta trae `establishmentId` y desconectarlo al cambiar de ámbito o al destruirse.

- [ ] **Step 5: Ejecutar los tests**

  Run: `pnpm exec ng test public-web --no-watch --include "**/availability-store.spec.ts" --include "**/public-availability-realtime.spec.ts"`
  Expected: PASS.

- [ ] **Step 6: Commit**

  ```bash
  git add apps/public-web/src/app/features/availability
  git commit -m "feat(public-web): sincroniza la disponibilidad del mapa en tiempo real"
  ```

---

### Task 8: `public-web` — vista ampliada del mapa

**Files:**

- Modify: `apps/public-web/src/app/features/availability/ui/public-map.ts`
- Create: `apps/public-web/src/app/features/availability/ui/public-map-expanded.ts`
- Create: `apps/public-web/src/app/features/availability/ui/public-map-expanded.html`
- Create: `apps/public-web/src/app/features/availability/ui/public-map-expanded.scss`
- Modify: `apps/public-web/src/app/features/availability/ui/space-selection.ts`
- Modify: `apps/public-web/src/app/features/availability/ui/space-selection.html`
- Modify: `apps/public-web/src/app/features/availability/ui/space-selection.scss`
- Modify: `apps/public-web/src/app/core/strings.ts`, `strings.en.ts`, `strings.ja.ts`
- Modify: `apps/public-web/src/app/features/availability/ui/public-map.spec.ts`

**Interfaces:**

- Produces: `PublicMap` con `providers: [provideKonvaMapEngine()]` (motor por instancia → el mapa inline y el ampliado coexisten).
- Consumes: `AvailabilityStore.layout()`, `AvailabilityStore.selectedElementId()`, `AvailabilityStore.select(id)`.

- [ ] **Step 1: Test del motor por instancia**

  En `public-map.spec.ts`: dos instancias de `PublicMap` en el mismo TestBed reciben motores distintos (el `port` de cada una) y una no destruye a la otra.

- [ ] **Step 2: Motor por instancia**

  En `public-map.ts`: añadir `providers: [provideKonvaMapEngine()]` al componente (import desde `@mapit/map-engine/adapters/konva/konva-map-engine`, el mismo camino que usa `app.config.ts`).

- [ ] **Step 3: Componente de vista ampliada**

  `public-map-expanded.ts`: `<dialog>` nativo (`showModal()`), dentro un `mp-public-map` con el mismo `layout` y el mismo `selectedId` del store; `close()` al pulsar Escape (nativo), al pulsar «Cerrar» y al cerrar el `<dialog>`; el foco vuelve al mapa inline; en ≤600 px el diálogo ocupa la pantalla.

- [ ] **Step 4: Cablear en la página**

  En `space-selection.html`: botón «Ampliar mapa» sobre el panel del mapa; al activarlo se abre el diálogo. La selección se hace contra el store, así que lista, mapa inline y mapa ampliado comparten el mismo estado.

- [ ] **Step 5: Textos**

  Añadir en `strings.ts` / `strings.en.ts` / `strings.ja.ts`: `availability.expandMap`, `availability.closeMap`, `availability.expandedMapTitle`.

- [ ] **Step 6: Ejecutar los tests y el build**

  Run: `pnpm exec ng test public-web --no-watch --include "**/public-map.spec.ts"`
  Expected: PASS.
  Run: `pnpm exec ng build public-web`
  Expected: build de producción sin errores y dentro del presupuesto de bundle.

- [ ] **Step 7: Commit**

  ```bash
  git add apps/public-web
  git commit -m "feat(public-web): permite ampliar el plano para elegir espacio"
  ```

---

### Task 9: Documentación del canal público y verificación integral

**Files:**

- Create: `docs/api/public-availability-events.md`
- Create: `apps/e2e/tests/public-web/public-map.spec.ts`

**Interfaces:**

- Consumes: todo lo anterior.

- [ ] **Step 1: Documentar el canal**

  En `docs/api/public-availability-events.md`: destino `/topic/establishments/{establishmentId}/availability`, cabeceras `tenantSlug` + `establishmentSlug` en el CONNECT, payload `availability.changed.v1`, quién puede suscribirse (público) y qué NO contiene (datos de clientes).

- [ ] **Step 2: E2E del flujo público**

  En `apps/e2e/tests/public-web/public-map.spec.ts` (proyecto `public-web`, un solo flujo): crear establishment/piso/sector/mesa con apariencia por la API staff; abrir el portal en «Elegir espacio»; comprobar que el lienzo tiene un nodo en la misma posición/tamaño que la mesa configurada; crear una reserva desde la consola y comprobar que el estado del portal cambia sin recargar; abrir la vista ampliada, seleccionar la mesa y cerrar, conservando la selección.

- [ ] **Step 3: Verificación completa**

  Run: `pnpm api:lint` → PASS.
  Run: `pnpm fe:test` → PASS.
  Run: `pnpm be:test` → PASS (requiere Docker).
  Run: `pnpm check` → PASS.
  Run: `pnpm --filter @mapit/e2e typecheck` → PASS (obligatorio al tocar E2E).
  Run: `pnpm --filter @mapit/e2e exec playwright test --project=public-web tests/public-web/public-map.spec.ts` → PASS (stack levantado).

- [ ] **Step 4: Detector de diseño**

  Run: `.agents\skills\impeccable\scripts\impeccable.cmd detect --json apps/public-web/src/app/features/availability`
  Expected: sin hallazgos; si hay avisos, corregir y volver a ejecutar una sola vez.

- [ ] **Step 5: Commit**

  ```bash
  git add docs/api apps/e2e
  git commit -m "test(e2e): cubre la fidelidad del mapa público y su actualización en vivo"
  ```
