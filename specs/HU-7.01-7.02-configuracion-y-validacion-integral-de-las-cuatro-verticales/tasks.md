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

## MAP-233 — Aplicar reglas de reservas por turno, evento/noche y estadía

- [ ] Contrato: `endDate` en mapa público, petición y respuesta pública; `403` en las dos creaciones de reserva.
- [ ] `BookingWindowPolicy` y `PublicReservationTimeRange` con `endDate` y paso nocturno.
- [ ] `CreateReservation`: gate, ventana y reservables por vertical.
- [ ] Mapa y lista públicos con reservables por vertical y perfil en la respuesta.
- [ ] Tests: política por modo (unit); reglas de las cuatro verticales, 409 y 403 (IT).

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

### MAP-328 — Continuidad y aceptación parcial (29/11/2026)

- [x] Preparar el [checklist reproducible de aceptación](acceptance-map-328.md), con estados y campos de evidencia; diagnóstico sobre `main` en `e6b5612ccc8347f98e4d7afa8127bf15b079f5cb`.
- [ ] Recuperar y adaptar `verticals.spec.ts` del [PR #60](https://github.com/GatoCoder282/MapIt/pull/60) cuando estén integradas las dependencias; no incorporar a `main` pruebas que dependan de endpoints o formularios ausentes.
- [ ] Ejecutar y registrar los flujos de las cuatro verticales, sus comprobaciones transversales y las validaciones de CA-18. Adjuntar evidencia propia del PR antes de dar MAP-328 por terminado.

**Alcance:** aceptación E2E reproducible de mesa/turno, VIP/noche, asiento/evento y habitación/estadía en Public Web, con comprobación de Console, aislamiento, flags, errores y QR MOCK cuando corresponda. La fase 3 ejecutó validaciones focalizadas; solo aprobó las comprobaciones parciales de perfil y altas con flags. La aceptación E2E sigue pendiente.

**Estado del código en `main`:** MAP-232 aporta catálogo, perfil y gate de Unleash; existen E2E genéricos de disponibilidad, reserva pública, reserva rápida de Console y pago, más `VerticalProfileIntegrationTest`. Siguen fuera de `main` el filtrado de Console de MAP-247, las ventanas y `endDate` de MAP-326/MAP-233, los formularios de MAP-234, la continuidad vertical de MAP-248 y la regresión específica de MAP-327/MAP-235. `verticals.spec.ts` no existe en `main`. La [rama remota de MAP-327](https://github.com/GatoCoder282/MapIt/tree/feat/christian799-hub/MAP-327-s7-continuidad-map-235-integracion-contratos-y-regresion-multi-tenant) conserva la cadena histórica, pero aún debe reconciliarse e integrarse por su responsable. Los PR #53–#60 se fusionaron en una cadena de ramas; solo el alcance de MAP-232 llegó después a `main` por otra vía.

**Estrategia mínima (corregida en fase 2):** `apps/e2e/tests/payment-live/flow.spec.ts` ya cubre el recorrido real de restaurante, conflicto `409`, QR MOCK y comprobante; no añadir otro E2E equivalente. `availability.spec.ts`, `booking.spec.ts` y `payment.spec.ts` ejercitan la UI con respuestas simuladas, y `quick-reservation.spec.ts` persiste la reserva de Console. Reutilizar integración para reglas, flags y aislamiento. Los tres flujos restantes del [commit histórico de MAP-249](https://github.com/GatoCoder282/MapIt/blob/cf39191b5da4bf7dd9354ce94d2017631578cfae/apps/e2e/tests/public-web/verticals.spec.ts) se recuperarán tras integrar sus dependencias; el helper actual `company-admin-fixture.ts` usa `global-login`. Ver [checklist](acceptance-map-328.md) para estados y criterios de salida.

## Notas de ejecución

### MAP-328 — Preparación documental (29/11/2026)

- Se partió de `main` en `e6b5612`; el commit nuevo desde la auditoría anterior corresponde a HU-7.08 y no resuelve las dependencias de verticales. Se verificó la ausencia de `verticals.spec.ts` en `main` y la presencia de su versión histórica en el PR #60. Se preparó el checklist enlazado arriba sin ejecutar pruebas ni producir evidencia de aceptación.

### MAP-328 — Fase 2: cobertura existente y ejecución pendiente (29/11/2026)

- Se encontró cobertura real de restaurante en `apps/e2e/tests/payment-live/flow.spec.ts`: el setup crea tenant y establecimiento `RESTAURANT`, mesas y reserva de prueba en PostgreSQL aislado; el navegador recorre disponibilidad, mapa, selección, reserva anónima, checkout, QR MOCK y comprobante. Comprueba además un `409` real y ausencia de autorización de staff en rutas públicas. `quick-reservation.spec.ts` cubre una reserva de mesa y solape desde Console. No se recuperó ni añadió otra prueba.
- Las pruebas `public-web/availability.spec.ts`, `booking.spec.ts` y `payment.spec.ts` usan `page.route` para simular API; sirven para UI y responsive, no para afirmar persistencia. `VerticalProfileIntegrationTest` contiene aislamiento de perfiles A/B y flag OFF/ON en altas, pero no se ejecutó en esta fase.
- Entorno: rama MAP-328 sobre `e6b5612`, máquina local; sin listeners en `:8080`, `:4200`, `:4300` ni `:5433`. `docker info --format '{{.ServerVersion}}'` falló porque el daemon Docker Desktop no está disponible. Se intentó `node node_modules/@angular/cli/bin/ng.js serve public-web --host 127.0.0.1 --port 4300` para una tanda de UI simulada, pero la compilación falló: el cliente API generado disponible exige `endTime` en `PublicReservationCreateRequest` y no exporta `BusinessApplicationsService`/`BusinessApplicationCreateRequest`. Se detuvo el servidor; no se regeneró el cliente porque esta fase prohíbe modificar archivos generados. **No se ejecutaron E2E ni integración; no hay evidencia de aceptación ni criterios aprobados**. En una siguiente tanda focalizada, con dependencias de entorno resueltas: construir el JAR y ejecutar únicamente `tests/payment-live/flow.spec.ts` con `playwright.payment-live.config.ts`, más `VerticalProfileIntegrationTest` si se necesita evidencia de aislamiento. Registrar comandos exactos, resultados y artefactos antes de cambiar estados del checklist.
- Discoteca, salón y hotel, la terminología por vertical y el formulario de Console siguen bloqueados por MAP-247/326/327/234/248. MAP-328 permanece parcial; `pnpm check`, suites globales y checks del PR siguen pendientes de la fase final.

### MAP-328 — Fase 3: validación focalizada (29/11/2026)

- Entorno local: Docker Desktop respondió (`docker info --format '{{.ServerVersion}}'`: 29.7.2); Node 24.21.0, pnpm 11.9.0 y Java Temurin 25.0.4.1 disponibles. `pnpm api:gen` terminó y se comprobaron `endTime` opcional en `PublicReservationCreateRequest` y las exportaciones de business application. El cliente generado está ignorado por Git y no forma parte de esta entrega. El wrapper Gradle recurrió al Java del sistema porque `JAVA_HOME` de `.env` apunta a una instalación anterior; no se modificó `.env`.
- `node tools/scripts/gradle.mjs :bootstrap:bootJar`: **aprobado** (`BUILD SUCCESSFUL`, 51 tareas).
- `pnpm --filter @mapit/e2e exec playwright test --config=playwright.payment-live.config.ts tests/payment-live/flow.spec.ts`: **fallido** por timeout de 180 s en `apps/e2e/tests/payment-live/flow.spec.ts:177`. El selector de opción `(100, 90)` del editor de Console no apareció. La ejecución terminó antes de la reserva pública, el conflicto `409`, QR MOCK y comprobante; por tanto CA-8/17 no quedan aprobados. No se modificó el test ni el editor, fuera del alcance documental de esta fase.
- `node tools/scripts/gradle.mjs :bootstrap:integrationTest --tests "com.mapit.verticals.VerticalProfileIntegrationTest"`: **aprobado**, 6 pruebas, 0 fallos, 0 errores, 0 omitidas. Verifica de forma parcial aislamiento de perfiles A/B y altas con flags OFF/ON; no demuestra aislamiento, flags ni ventanas de reservas.
- Discoteca, salón y hotel siguen bloqueados por MAP-247/326/327/234/248. Los E2E históricos no se ejecutaron ni recuperaron. Consultar el [checklist](acceptance-map-328.md) para estados por escenario. `pnpm check` y la entrega Git/PR se registrarán por separado tras su resultado.
- `pnpm check`: **fallido** (código 1) solo en formato. `prettier --check .` incluyó el directorio local ajeno `qa-pr78/` y señaló 171 archivos generados sin formato; se conservaron intactos. Pasaron lint frontend, tipos, tests frontend (Console 605/605, Public Web 154/154, libs 180/180), build de ambas apps, hash del contrato API y build/tests/ArchUnit backend. El requisito previo al push sigue incumplido; no se realizó commit, push ni PR. La captura de Checks de GitHub no existe.

### MAP-328 — Verificación final para entrega parcial (29/11/2026)

- El antiguo worktree `qa-pr78/` dejó archivos residuales locales que Prettier incluía en su recorrido. Se añadió **solo durante las verificaciones** `/qa-pr78/` a `.prettierignore`, después de respaldar sus bytes fuera del repositorio; `prettier --file-info` confirmó `qa-pr78/README.md` ignorado y `README.md` del proyecto incluido. `pnpm exec prettier --check .`: **aprobado**. No se tocó el directorio residual.
- `pnpm check`: **aprobado** (código 0). Pasaron formato, lint, tipos, tests frontend (Console 605/605, Public Web 154/154, libs 180/180), builds de Console y Public Web, contrato API y backend con tests/ArchUnit. Se restauró `.prettierignore` byte a byte y su SHA-256 original/final coincide: `E182BA129B7C2B08C0AB20E2F941A6AD1EA6B4A75F3292F47FFB1E7E5F83E591`. La exclusión temporal no forma parte del cambio versionado.
- La configuración habitual `apps/e2e/playwright.config.ts` selecciona Console, Public Web y business onboarding; el flujo `tests/payment-live/flow.spec.ts` usa `playwright.payment-live.config.ts` aparte y **no** se ejecuta con el `pnpm e2e` habitual de CI. Su intento focalizado previo permanece **fallido** antes de la reserva pública; no aprueba restaurante, `409`, QR MOCK ni comprobante. Discoteca, salón y hotel siguen bloqueados por MAP-247/326/327/234/248. No se repitieron las pruebas focalizadas.
- Esta entrega documenta resultados parciales; MAP-328 y los criterios E2E pendientes continúan abiertos. Los checks remotos y la captura del PR se registrarán cuando existan resultados del PR actual.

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
