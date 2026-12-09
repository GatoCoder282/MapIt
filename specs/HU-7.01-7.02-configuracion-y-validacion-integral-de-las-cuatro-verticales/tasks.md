# Tareas — HU-7.01/7.02 Configuración y validación integral de las cuatro verticales

## MAP-232 — Definir y resolver vertical por establecimiento/Tenant con Unleash

- [x] Contrato: `VerticalProfile`, `GET /establishments/{id}/vertical-profile`, `GET /sectors/{id}/vertical-profile`, `403 vertical-disabled` en `createEstablishment`; `pnpm api:lint` y `pnpm api:gen`.
- [x] `shared-kernel/vertical`: catálogo, perfil, modo de reserva, gate y excepción.
- [x] `FeatureFlagPort.isEnabledFor` con contexto de tenant en Unleash; defaults `true` en los 3 sitios.
- [x] `spaces`: gate en el alta de establecimiento y lectura del perfil por establecimiento/sector.
- [x] `bootstrap`: advice `403 vertical-disabled`.
- [x] Tests: catálogo y gate (unit); perfil A/B, `404` cruzado y `403` con flag apagada (IT).

## MAP-247 — Configurar catálogo de elementos y plantillas para las cuatro verticales

- [ ] `SpaceElementTypePolicy` delega en el catálogo; actualizar su test.
- [ ] Console: la biblioteca del editor filtra tipos base y plantillas por `allowedElementTypes`.
- [ ] Tests: política (unit) y biblioteca filtrada (Vitest).

## MAP-233 / MAP-326 — Aplicar reglas de reservas por turno, evento/noche y estadía

- [x] Contrato: `endDate` en mapa público, petición y respuesta pública; `vertical` en mapa público; `partySize` opcional en reserva pública; `403` (`VerticalDisabled`) en las dos creaciones de reserva; `STAGE` retirado de `PublicAvailabilityElement`.
- [x] `BookingWindowPolicy` (Strategy por `BookingMode`) y `PublicReservationTimeRange` con `endDate`, cruce nocturno (`NIGHT`/`EVENT`) y defaults `15:00`/`12:00` (`STAY`).
- [x] `CreateReservation` y `CreatePublicReservation`: `VerticalGate` (`403 vertical-disabled`), ventana temporal por vertical, reservables por vertical y validación de capacidad (`partySize`).
- [x] Mapa y lista públicos (`JdbcPublicAvailabilityMapRepository`, `JdbcPublicAvailabilityRepository`) con reservables por vertical, `endDate`, `vertical` (`VerticalProfile`) y `selectable = false` cuando la vertical está deshabilitada.
- [x] Tests: `BookingWindowPolicyTest`, `PublicReservationTimeRangeTest`, `ReservationResourceTest`, `CreateReservationTest`, `CreatePublicReservationTest` (unit); `VerticalReservationRulesIntegrationTest` + regresión de `ReservationCreationIntegrationTest`, `PublicReservationIntegrationTest`, `PublicAvailabilityIntegrationTest`, `ReservationPersistenceIsolationIntegrationTest`, `VerticalProfileIntegrationTest` y `PublicPaymentFlowIntegrationTest` (IT con Testcontainers).

## MAP-234 — Adaptar frontend a terminología y formularios de las cuatro verticales

- [ ] `STRINGS.verticals` en Console y Public Web.
- [ ] Public Web: buscador y reserva por modo (turno, noche, evento, estadía).
- [ ] Console: asistente con verticales habilitadas; formulario de reserva interna por vertical.
- [ ] Tests de stores (Vitest).

## MAP-248 — Integrar las cuatro verticales con mapa, disponibilidad y reservas

- [ ] `endDate` en rutas públicas disponibilidad → reserva → checkout; rango de días en confirmación.
- [ ] Verificar pago MOCK sin cambios cuando la política lo habilita.

## MAP-235 — Validar integración, contratos, aislamiento multi-tenant y regresiones

- [ ] IT de aislamiento tenant/establishment del perfil y de la reserva por vertical.
- [ ] Regresión HU-6.01/6.02/6.03 (`PublicAvailability*`, `PublicReservation*`, `PublicPaymentFlow*`).
- [ ] `pnpm api:check`, `pnpm check`, `pnpm be:test`, `pnpm be:it`, `pnpm fe:test`.

## MAP-249 — E2E y aceptación reproducible de Restaurante, Discoteca, Salón y Hotel

- [ ] `apps/e2e/tests/public-web/verticals.spec.ts`: una reserva pública por vertical y negativos por API.
- [ ] `pnpm e2e` (o CI) y captura de checks en verde en el PR.

## Notas de ejecución

### Preparación

- MAP-231 consolida HU-7.01 y HU-7.02 (MAP-239 sustituida). Subtareas: MAP-232, MAP-233,
  MAP-234, MAP-235, MAP-247, MAP-248, MAP-249. Lectura de Jira el 29/10/2026.
- `main` en `65f5206`: MAP-229 (pago QR) ya mergeado (#52), así que el tramo de pago no está
  bloqueado aunque Jira lo muestre en QA.
- La vertical ya estaba persistida por establecimiento (`establishment.type`, `NOT NULL` + `CHECK`
  desde V5) y era inmutable (RN-3 de CU-04): la decisión tenant vs establecimiento no necesita
  migración (spec D1).
- `vertical.hotel` y `vertical.event-hall` existían en los tres sitios pero ningún código las leía.

### MAP-232 — Resolución y habilitación

- Contrato: `VerticalProfile`, `BookingMode`, `GET /establishments/{id}/vertical-profile`,
  `GET /sectors/{id}/vertical-profile` y la respuesta `VerticalDisabled` (403) en
  `createEstablishment`. `pnpm api:lint` sin errores (las 2 advertencias de `/health` y
  `/demo-items` ya estaban en `main`).
- `shared-kernel/vertical`: `Vertical`, `BookingMode`, `VerticalProfile`, `VerticalCatalog`,
  `VerticalGate`, `VerticalDisabledException`. `bootstrap/VerticalWiring` publica el gate y
  traduce la excepción a `403 https://mapit.local/problems/vertical-disabled` con `vertical`.
- `FeatureFlagPort.isEnabledFor(flag, tenant)` es un método por defecto: los diez IT que
  sustituyen el puerto por un doble siguen compilando y, como solo usan restaurantes, no
  cambian de comportamiento. Unleash lo implementa con `UnleashContext` (`tenantId`).
- Las rutas de establecimientos siguen abiertas con `DemoTenantContext` (temporal de CU-04):
  un anónimo cae en el tenant demo y recibe 404 por un establecimiento ajeno, no 401.
- El backend serializa nulos con `default-property-inclusion: non_null`; el perfil declara
  `@JsonInclude(ALWAYS)` porque el contrato exige los campos nulos según el modo.
- El proxy de Unleash del navegador no recibe el tenant: en Console la flag solo deshabilita la
  opción del selector; quien decide es el backend (403) y la UI muestra el motivo.
- Verificación: `pnpm be:test` verde; `VerticalProfileIntegrationTest` (6 casos) verde con
  Testcontainers; `ng test libs` de flags (7) verde; `pnpm fe:typecheck` y ESLint de los
  archivos tocados sin avisos.

### MAP-326 (Continuidad MAP-233) — Reglas de reservas por vertical

- **Contrato OpenAPI (`packages/api-contract/openapi.yaml`):** añadidos `endDate` y `vertical`
  (`VerticalProfile`) a `PublicAvailabilityMap`, `endDate` opcional a `findPublicAvailabilityMap`,
  `findPublicAvailability` y `PublicReservationCreateRequest`, `endDate` a `PublicReservation`,
  `partySize` opcional en reserva pública, `403 VerticalDisabled` en ambas creaciones de reserva y
  retiro de `STAGE` de `PublicAvailabilityElement`. Validado con `pnpm api:lint` (0 errores) y
  cliente TS regenerado con `pnpm api:gen`.
- **Dominio (`reservations-domain`):** extraído `BookingWindowPolicy` (patrón Strategy por
  `BookingMode`: `SHIFT`, `NIGHT`, `EVENT`, `STAY`) para que `CreateReservation`,
  `PublicReservationTimeRange` y el futuro motor de horarios/cierres (`MAP-316`) compartan un
  único punto de validación sin duplicar `ReservationService`. `PublicReservationTimeRange`
  resuelve llegada sin fin en restaurante (90 min), cruce de medianoche en `NIGHT`/`EVENT`,
  estadías de `STAY` con defaults `15:00`/`12:00` y rechazo de horarios inexistentes en DST.
- **Aplicación e infraestructura (`reservations-application`, `reservations-infrastructure`,
  `bootstrap`):**
  - `CreateReservation` y `CreatePublicReservation` inyectan `VerticalGate` y validan la flag por
    tenant tras resolver el establecimiento (`404` si es ajeno/inexistente, nunca `403` cruzado;
    `403 vertical-disabled` si está apagada, antes de bloquear recursos o crear `Person`).
  - Capacidad (`partySize`): generalizada a cualquier elemento reservable de la vertical en staff
    (conservando el margen `QUICK_PREPARATION_MINUTES` exclusivamente para reservas rápidas de
    staff con `created_by IS NOT NULL`) y soportada de forma opcional en reserva pública (100%
    retrocompatible con `MAP-228`).
  - Disponibilidad y mapa públicos filtran por `VerticalCatalog.of(vertical).isReservable(type)`,
    marcan `selectable = false` cuando `!enabled` manteniendo `availability` fiel, y serializan
    campos nulos obligatorios de `VerticalInfo` mediante `PublicSpatialJsonConfiguration` (sin
    importar Jackson en dominio).
- **Limitación explícita (D6 — Salón de eventos):** el motor y los endpoints aceptan múltiples
  ubicaciones numeradas (`spaceElementIds`, 1..100), probado en staff; el flujo actual del portal
  público (`MAP-228`) mantiene selección única por reserva hasta `MAP-234`/`MAP-248`.
- **Estabilización detectada en IT existente:** `ReservationCreationIntegrationTest` usaba
  `Instant.now() + 1h..2.5h` para reserva rápida de restaurante, lo que cruzaba la medianoche
  local (`America/La_Paz`) al ejecutarse de noche; fijado a día siguiente 14:00 local. En
  `PublicAvailabilityIntegrationTest`, la fixture `STARTS_AT_NEXT_DAY` en `RESTAURANT` pasó de
  `SEAT` (no reservable en restaurante) a `SECTOR_ZONE`.
- **Verificación ejecutada:** `pnpm api:lint`, `pnpm api:gen`, `pnpm be:test` (incluye ArchUnit),
  `pnpm fe:test` (`console`, `public-web`, `libs`), `node tools/scripts/gradle.mjs
:bootstrap:integrationTest --tests "com.mapit.reservations.*" --tests "com.mapit.verticals.*"
--tests "com.mapit.payments.PublicPaymentFlowIntegrationTest"` (74/74 en verde tras corregir la
  fixture horaria) y `pnpm check`. Evidencia visual de Checks del PR pendiente al abrir el PR en
  GitHub.
