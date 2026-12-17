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

## MAP-327 — Fase 1: preparación y cobertura (8/12/2026)

- [x] Actualizar origin/main y crear rama propia desde d33bbf0 en un worktree independiente; conservar MAP-328 y la rama histórica intactas.
- [x] Registrar CA-1…CA-18, pruebas de main, material histórico, huecos y bloqueos en [validation-map-327.md](validation-map-327.md).
- [x] Seleccionar VP/PA/PR/PF/CR/SE/RL y pruebas frontend actuales para conservar; reservar VR/BW y casos verticales históricos para adaptación tras integrar dependencias.
- [ ] Confirmar e integrar las entregas de MAP-326, MAP-234 y MAP-248; contrastar el alcance ya presente de MAP-247 en main.
- [ ] Siguiente incremento: adaptar solo las pruebas verticales faltantes, revisar fallback de Unleash y fechas fijas, y verificar contratos sin copiar la cadena histórica.
- [ ] Ejecutar pruebas focalizadas, pnpm api:lint, api:check, check y be:it cuando corresponda; registrar commit, comando, resultado y evidencia. Playwright/aceptación de CA-17 queda en MAP-328.

### Nota de ejecución — MAP-327, fase 1

Base: origin/main d33bbf00f8155f1c7822d20a86b097ff82128124. La rama histórica de christian799-hub diverge 9/22 commits respecto de main remoto y contiene trabajo de otras subtareas. En main ya existen perfil y pruebas de MAP-232, política de elementos basada en catálogo, prueba de biblioteca de hotel y algunas comprobaciones de ventana de restaurante; no equivalen a la reserva por cuatro verticales. No se modificaron código, contrato, pruebas, Jira ni datos. No se ejecutaron suites en esta fase documental.

## MAP-327 — Fase 2: cobertura independiente (8/12/2026)

- [x] CA-4: probar tenantId en UnleashContext, decisiones A/B, OFF explícito y delegación del default true de hotel/salón; conservar pruebas de otras flags.
- [x] CA-7: ampliar SpaceElementApiIntegrationTest con SEAT en restaurante (400), junto al ROOM existente; no duplicar SpaceElementTypePolicyTest.
- [x] Ejecutar solo UnleashFeatureFlagAdapterTest: 4 pruebas, 0 fallos, 0 errores, BUILD SUCCESSFUL.
- [x] Ejecutar SpaceElementApiIntegrationTest en la fase 3; la fase 2 solo añadió el caso.
- [ ] Aclarar D3 frente a la caché del SDK: una interrupción conserva el valor conocido; el default true se aplica sin configuración de la flag. Ver [matriz](validation-map-327.md#fase-2--ca-4-y-ca-7-8122026).
- [ ] Esperar MAP-326/234/248 para adaptar pruebas de reservas y frontend; mantener pendiente MAP-328 para CA-17.

### Nota de ejecución — MAP-327, fase 2

La prueba unitaria focalizada se ejecutó sobre d33bbf0 más los cambios locales de esta fase. El XML Gradle de UnleashFeatureFlagAdapterTest registró 4/4. SpotlessJavaCheck de los dos módulos pasó después de corregir finales de línea CRLF en los Java editados; el primer intento falló solo por formato. El mock de fallback no es evidencia de una caída real. SpaceElementApiIntegrationTest, suites completas y pnpm check no se ejecutaron. No se modificaron código funcional, contratos ni otras ramas.

## MAP-327 — Fase 3: integración focalizada y entrega parcial (8/12/2026)

- [x] Confirmar rama d33bbf0 y diff local; Docker Desktop 29.7.2 disponible fuera del sandbox.
- [x] Ejecutar en una invocación VerticalProfileIntegrationTest y SpaceElementApiIntegrationTest: 6/6 + 9/9, 0 fallos, 0 errores, 0 omitidos.
- [x] Registrar CA-1/2/3 y CA-7 verificados sobre esta base; conservar CA-4 parcial.
- [x] Proponer en [validation-map-327.md](validation-map-327.md#fase-3--integración-focalizada-y-entrega-parcial-8122026) la aclaración de D3 sobre caché, OFF explícito y default true; pendiente de confirmación del equipo.
- [ ] Integrar dependencias MAP-326/234/248 y ejecutar regresiones finales, contratos y CA-17 en su ticket MAP-328.
- [ ] Antes de cualquier commit: ejecutar pnpm check y confirmar que incluya backend; después cumplir el control previo al push.

### Nota de ejecución — MAP-327, fase 3

Comando: node tools/scripts/gradle.mjs :bootstrap:integrationTest --tests "com.mapit.verticals.VerticalProfileIntegrationTest" --tests "com.mapit.spaces.SpaceElementApiIntegrationTest". Base d33bbf00f8155f1c7822d20a86b097ff82128124 con diff local de MAP-327. BUILD SUCCESSFUL; XML: 15 pruebas, 0 fallos, 0 errores, 0 omitidas. Hubo avisos del NotificationDeliveryWorker durante el apagado del contexto sin fallos de JUnit. No se ejecutaron suites completas, pnpm check ni E2E. La entrega es parcial y no completa MAP-327/MAP-328.

## MAP-249 — E2E y aceptación reproducible de Restaurante, Discoteca, Salón y Hotel

- [ ] `apps/e2e/tests/public-web/verticals.spec.ts`: una reserva pública por vertical y negativos por API.
- [ ] `pnpm e2e` (o CI) y captura de checks en verde en el PR.

### MAP-328 — Continuidad y aceptación parcial (29/11/2026)

- [x] Preparar el [checklist reproducible de aceptación](acceptance-map-328.md), con estados y campos de evidencia; diagnóstico sobre `main` en `e6b5612ccc8347f98e4d7afa8127bf15b079f5cb`.
- [x] Recuperar el E2E real de restaurante y pago MOCK frente al editor y formulario público vigentes (14/12/2026): flujo completo aprobado, sin reemplazar el conflicto `409` ni las comprobaciones de persistencia y comunicación.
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

### MAP-328 — Fase 1 funcional (14/12/2026)

- Inicio: rama existente en `54b05b12`, un commit propio y uno detrás de `origin/main` (`d33bbf00`); PR #92 abierto Draft, #96 y #97 abiertos. `git fetch origin --prune` y `git rebase origin/main` aprobaron; el commit documental se conservó. Los directorios locales sin seguimiento `.agents/skills/new-*`, `.codex/` y `qa-pr78/` no se tocaron.
- El editor ya no expone la opción `(100, 90)`. Se añadió el ID del elemento a su fila, se pasó `floorId` al editor y se ajustó el test para guardar metadatos por `map-save`/`PUT /layout`. Después de recargar, el test comprueba etiqueta y capacidad en la UI y por API. Public Web ahora pide “Hora de llegada” al restaurante y calcula 90 minutos; se adaptaron el formulario y la expectativa del payload sin `endTime`. Se esperó la URL de selección antes de recargar tras volver desde la reserva.
- Entorno: Node 24.21.0, pnpm 11.9.0, JDK Temurin 25.0.4.1 y Docker 29.7.2 disponibles. `pnpm api:gen`: aprobado, cliente ignorado por Git regenerado. `node tools/scripts/gradle.mjs :bootstrap:bootJar`: `BUILD SUCCESSFUL` (51 tareas). El wrapper usó el JDK del sistema porque `JAVA_HOME` en `.env` apunta a una ruta antigua; no se modificó `.env`.
- `pnpm --filter @mapit/e2e exec playwright test --config=playwright.payment-live.config.ts tests/payment-live/flow.spec.ts`: primer intento falló al buscar “Hora de inicio” tras superar el editor; segundo intento alcanzó el `409` real y falló al recargar antes de concluir la navegación de regreso; tercer intento **aprobado, 1/1 (2.2 min)**. Incluye reserva anónima, conflicto `409`, QR MOCK, persistencia de estado, webhook/STOMP/HTTP y comprobante. Evidencia reproducible: el comando anterior, sobre JAR actualizado, backend y PostgreSQL propios de `payment-live`; reporter con redacción y sin traza persistente.
- El test histórico `verticals.spec.ts` (`cf39191`) no se copió: sus selectores y formularios no coinciden con Public Web actual y duplicaría el E2E de restaurante. `companyAdminFixture` ya usa `global-login` y devuelve los IDs necesarios. Discoteca nocturna, salón con asiento y hotel con dos noches siguen sin flujo integral reproducible en `main` por MAP-326/247/234/248; #96/#97 son referencias abiertas, no evidencia integrada. Ver [checklist](acceptance-map-328.md).
- `pnpm check`: primer intento falló solo en `ng test libs` por una interfaz huérfana de observabilidad dentro del cliente OpenAPI ignorado, tras el revert de `main`; el generador no la eliminó al ejecutarse sobre la salida previa. Se limpió solo `libs/api-client/src/lib/generated/` (sin archivos versionados) y se repitió `pnpm api:gen` (206 archivos) y `pnpm exec ng test libs --no-watch` (**179/179**). Segundo `pnpm check`: **aprobado, código 0**; formato, lint, tipos, Console **602/602**, Public Web **154/154**, libs **179/179**, ambos builds, hash del contrato y backend con tests/ArchUnit. `.prettierignore` excluyó `/qa-pr78/` solo durante cada check y quedó restaurado byte a byte; el directorio residual ajeno no se tocó. `pnpm check` no ejecuta el E2E focalizado ni `api:lint`. No se realizó commit, push, merge, cambio en Jira ni uso del slot QA; la captura de checks remotos sigue pendiente.
- Observación de aplicación no bloqueante: la tercera ejecución registró un `NG0911: View has already been destroyed` desde `BookingPage.submit` después de navegar. El E2E pasó; aislar este error de ciclo de vida en una fase posterior si se reproduce fuera del recorrido de prueba.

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

## MAP-327 — Corrección focalizada del CI de PR #96 (9/12/2026)

- [x] Revisar el fallo remoto de `ReservationCreationIntegrationTest.quickReservationProtectsPreparationTimeFromOrdinaryReservations`: 201 esperado, 400 obtenido en [job de integración bootstrap](https://github.com/GatoCoder282/MapIt/actions/runs/48207463557/job/147975885995), base `66e0b2f14d39de3b9f6c7c58fd862885d64427e1`.
- [x] Confirmar la dependencia temporal: restaurante con zona predeterminada `America/La_Paz`, reserva de 90 minutos y prohibición de cruce de fecha local; el horario aproximado del CI produce 23:04–00:34. El cuerpo HTTP remoto no está disponible, por lo que la causa exacta de ese 400 sigue inferida.
- [x] Fijar únicamente el inicio del método a mañana a las 12:00 locales, sin cambiar duración, 201/409, `partySize` ni evento persistido.
- [x] Ejecutar solo el método afectado: primer intento detenido por Docker no iniciado (`initializationError`); segundo intento, con Docker 29.7.2, `BUILD SUCCESSFUL` y XML 1/1, 0 fallos, 0 errores, 0 omitidas.
- [x] Verificar formato Java con `:bootstrap:spotlessJavaCheck`.
- [x] Verificar formato Markdown y `git diff --check`: ambos aprobados.
- [ ] Antes del commit y push posteriores, ejecutar `pnpm check`; esperar confirmación de GitHub Actions. Mantener el PR #96 en borrador.

### MAP-328 — Fase 2 funcional (15/12/2026)

- Se conservaron los cambios funcionales sin commit de fase 1 sobre HEAD `85542c8` y base `origin/main` `d33bbf0`. `git fetch origin --prune` confirmó la base; PR #92 Draft y dependencias #96/#97 siguen abiertos. No se incorporaron ramas ajenas ni se tocaron los directorios sin seguimiento preexistentes.
- Se recuperó del `verticals.spec.ts` histórico la idea de crear datos por vertical, adaptándola a `companyAdminFixture`/`global-login`, rutas, contrato y selectores vigentes. El fixture devuelve el JWT de su sesión ADMIN para configurar y leer sus propios datos. El nuevo spec usa datos independientes, fechas futuras de `America/La_Paz` y HTTP real sin intercepción. Se desactivó la retención de medios del spec porque las URL posteriores a reservar llevan capacidades de acceso.
- Discoteca: NIGHTCLUB, perfil NIGHT, zona `SECTOR_ZONE` persistida, mapa seleccionable y reserva pública 19:00–21:00 con lectura por staff: **aprobado desktop/mobile**. El diagnóstico de fase 2 obtuvo `400` al solicitar 23:00–04:00 porque el contrato actual exige fin mayor que inicio en la misma fecha. En fase 3 se retiró esa aserción del E2E: MAP-326 debe convertir la noche cruzada en un caso positivo; CA-9 sigue pendiente.
- Salón: EVENT_HALL, perfil EVENT, butaca `SEAT` etiquetada y persistida, reserva pública 18:00–20:00, lectura por staff y repetición del payload con `409`: **aprobado desktop/mobile**. La revisión de `spec.md` en fase 3 confirma **CA-10 aprobado** por estos dos resultados concretos; CA-14 y la aceptación integral de CA-17 permanecen pendientes por MAP-234/247/248.
- Hotel: HOTEL, perfil STAY, `ROOM` persistida, mapa DAY y fecha pública visible: **aprobado desktop/mobile** hasta disponibilidad. El editor de Console existente también inserta y recupera ROOM. El contrato carece de `endDate` y la validación STAY exige dos fechas distintas; no se intentó una reserva genérica por horas ni se declaró CA-11 integral. Pendientes MAP-326/234/248.
- Verificación E2E real: `--project=public-web tests/public-web/verticals.spec.ts --workers=1` **3/3**; `--project=public-web-mobile` **3/3**; `--project=console tests/console/multi-vertical-editor.spec.ts --workers=1` **4/4**. Comando completo: `pnpm --filter @mapit/e2e exec playwright test` seguido de esos argumentos. El stack usó PostgreSQL 17 desechable en `localhost:55433` porque la base local habitual tiene migraciones V40–V43 incompatibles con esta rama y un rol global de V39; el contenedor se retiró al terminar. No se alteró la base habitual.
- Restaurante: `pnpm --filter @mapit/e2e exec playwright test --config=playwright.payment-live.config.ts tests/payment-live/flow.spec.ts` **1/1**. El fixture y la aserción confirman llegada 11:00, salida 12:30 (90 min) en mapa, respuesta y fila PostgreSQL; se mantuvieron el `409` real, QR MOCK, webhook/STOMP/HTTP y comprobante. `BookingPage.submit` registra `afterNextRender` solo si `DestroyRef` sigue vivo tras `await store.submit()`. La nueva aserción de consola para `NG0911` pasó vacía; el error observado en fase 1 era del ciclo de vida de navegación de la aplicación.
- Integración: `node tools/scripts/gradle.mjs :bootstrap:integrationTest --tests "com.mapit.verticals.VerticalProfileIntegrationTest" --tests "com.mapit.reservations.PublicReservationIntegrationTest" --tests "com.mapit.reservations.PublicAvailabilityIntegrationTest" --tests "com.mapit.reservations.ReservationPersistenceIsolationIntegrationTest"` **BUILD SUCCESSFUL**, 25 pruebas, 0 fallos, 0 errores, 0 omitidas. Cubre flags/aislamiento de perfil, disponibilidad, reserva pública y persistencia aislada.
- `pnpm --filter @mapit/e2e exec tsc --noEmit` y `git diff --check`: **aprobados**. Primer `pnpm check`: falló solo en ESLint por un `any` de `postDataJSON()` en el spec nuevo; se tipó como `unknown` y el ESLint focalizado pasó. Segundo `pnpm check`: **aprobado, código 0**, con formato, lint, tipos, Console **602/602**, Public Web **154/154**, libs **179/179**, ambos builds, hash API y backend con tests/ArchUnit. `/qa-pr78/` se excluyó de Prettier solo durante los checks y `.prettierignore` se restauró byte a byte al terminar; no se versionó ninguna exclusión. La suite E2E global se registra abajo tras su ejecución. No hubo commit, push, merge, cambio de Jira ni despliegue QA/producción.
- Primer intento de suite E2E global: `pnpm --filter @mapit/e2e exec playwright test --workers=2` sobre stack local y PostgreSQL desechable: **118 aprobadas, 1 fallida, 9 omitidas, 1 sin ejecutar** (7,3 min). Falló solo `console/platform-settings.spec.ts` de HU-7.07 al intentar encender `mapit.s6.platform-settings`: la flag faltaba en el Unleash local (GET `404`), por lo que business onboarding no se ejecutó por la dependencia de proyectos. `pnpm db:seed:flags` creó 4 flags faltantes y conservó 11 existentes; GET de la flag pasó a `200`. La repetición focalizada `--project=console tests/console/platform-settings.spec.ts --workers=1` pasó **1/1**.
- Segunda suite E2E global, mismo comando con el entorno preparado: **120 aprobadas, 9 omitidas, 0 fallidas (8,0 min)**. Incluye los seis casos nuevos de `verticals.spec.ts` en desktop/mobile, editor de Console y el flujo dependiente `business-onboarding` aprobado. Las nueve omisiones son los `test.skip` definidos en otras suites/proyectos; no se añadieron skips en MAP-328. Se detuvo y retiró el contenedor PostgreSQL desechable al terminar; no se realizó commit, push, merge, cambio de Jira ni despliegue QA/producción.

### MAP-328 — Fase 3: revisión y preparación de entrega (15/12/2026)

- Auditoría: HEAD local `85542c8` sobre `origin/main` `d33bbf0`; PR #92 Draft apunta al commit antiguo `54b05b12`. `git range-diff e6b5612..54b05b12 d33bbf0..85542c8` confirma que el commit documental remoto y su versión rebasada son equivalentes. PR #96 y #97 siguen abiertos. No se incorporaron ramas ajenas ni se modificaron los directorios sin seguimiento preexistentes.
- Se revisaron los seis archivos funcionales/de pruebas: el fixture reutiliza `global-login`, cada caso nuevo crea datos independientes, Public Web no envía JWT, las fechas usan `America/La_Paz` y las URL con capacidades no se retienen en medios. Se quitó del E2E de discoteca la aserción `23:00–04:00 → 400`: el `400` observado en fase 2 queda como diagnóstico del contrato actual y no debe impedir el futuro positivo de MAP-326. No se cambió ninguna regla de negocio.
- Se contrastaron los criterios con `spec.md`: **CA-10 aprobado** por reserva real de `SEAT` y conflicto `409`; CA-8 parcial, CA-9 y CA-11 pendientes, CA-14 pendiente, CA-17 parcial por hotel. El mapa de aceptación se consolidó en seis secciones con un solo estado vigente y notas históricas separadas. `plan.md` y los criterios originales no cambiaron.
- Se verificó que los nueve skips del E2E global de fase 2 provienen de `my-account.spec.ts` (6), `notification-center-live.spec.ts` (2) y `platform-settings.spec.ts` en Console tablet (1); `verticals.spec.ts` no añade skips. La corrección de `NG0911` sigue siendo el guard de `DestroyRef.destroyed` tras el submit asíncrono, cubierta por `payment-live` 1/1 sin ocultar el error.
- PR #92: se preparó un título igual al resumen actual de Jira y una descripción breve conforme a `.github/pull_request_template.md` y al estilo de PR #96. Se dejan sin marcar los checks remotos y la captura del propio PR, aún inexistentes. No se hizo commit, push, merge, cambio en Jira ni actualización remota del PR.
- CA-18, integración completa: `pnpm be:it` **BUILD SUCCESSFUL** (24 min 43 s). Los reportes JUnit de `integrationTest` contienen **279 pruebas en 48 suites, 0 fallos, 0 errores y 0 omisiones**. El log emitió avisos de cierre de pools al retirar contenedores, pero el proceso terminó con código 0. Junto con el `pnpm check` y Playwright global de fase 2, CA-18 tiene evidencia local completa; faltan solo los checks remotos y la captura para la entrega del PR.
- Validación final de fase 3: `verticals.spec.ts` pasó de nuevo **3/3 en desktop y 3/3 en móvil** tras retirar la aserción nocturna. `pnpm --filter @mapit/e2e exec tsc --noEmit` y `pnpm check` terminaron con código 0; el check ejecutó formato, lint, tipos, 602 pruebas de Console, 154 de Public Web, 179 de libs, ambos builds, hash API y backend con tests/ArchUnit. `git diff --check` no encontró errores. Se retiró la base PostgreSQL desechable y se restauró `.prettierignore` a su contenido original; no se hizo commit ni operación remota.

### MAP-328 — Fase 4: publicación sobre main actualizado (16/12/2026)

- `git fetch origin --prune` confirmó `origin/main` `57e6c27` y la rama remota MAP-328 `54b05b12`. PR #96 (MAP-327) ya está integrado; PR #97 (MAP-326) sigue abierto. Se conservó el incremento de ocho archivos en el commit local `ad52047c`; el worktree de entrega nació de la rama remota, incorporó `main` mediante merge `d62c3b26` y trasladó solo ese incremento. El único conflicto fue `tasks.md`: se conservaron completas las notas integradas de MAP-327 y las propias de MAP-328. No se usó force push, reset ni limpieza de directorios ajenos.
- En el worktree limpio se instalaron dependencias del lockfile con pnpm 11.9.0 en modo offline y se regeneró el cliente TypeScript: 218 archivos generados, ninguno versionado. `pnpm api:lint` validó el contrato; quedan las dos advertencias preexistentes de `/health` y `/demo-items`. `pnpm --filter @mapit/e2e typecheck` y las 30 pruebas de `node --test tools/scripts/*.test.mjs` pasaron.
- El primer `pnpm check` sobre la nueva base terminó con código 0 e incluyó backend con Java 25 y Docker: formato, lint, tipos, Console 610/610, Public Web 164/164, libs 187/187, ambos builds, hash API y backend con tests/ArchUnit. La repetición final posterior al ajuste E2E y a estas notas también terminó con código 0; el backend se ejecutó y quedó `BUILD SUCCESSFUL`.
- La prueba de las nuevas verticales pasó 6/6 (discoteca, salón y hotel en desktop y móvil). El editor de Console pasó 4/4. El E2E `payment-live` detectó dos expectativas incompatibles con el mapa público integrado en `main`: el canvas ahora se escala/centra y el mapa móvil ya no desplaza horizontalmente. Se ajustaron únicamente las coordenadas del clic real y la comprobación de encaje/foco; la tercera ejecución pasó 1/1, preservando reserva, `409`, QR MOCK, webhook/STOMP/HTTP, comprobante y regresión NG0911.
- Suite E2E global: 123 aprobadas, 1 omitida, 0 fallidas (8,8 min). La única omisión es `tenant-observability` en Console tablet, declarada fuera de MAP-328; los seis casos nuevos pasaron. `pnpm be:it` terminó `BUILD SUCCESSFUL` en 26 min 50 s; JUnit registra 288 pruebas en 49 suites, 0 fallos, 0 errores y 0 omisiones. El stack E2E usó PostgreSQL 17 desechable en `localhost:55933`, sin usar la base habitual, QA ni producción.
- CA-10 sigue aprobado por `SEAT` y conflicto `409`; CA-8 es parcial; CA-9, CA-11 y CA-14 siguen pendientes; CA-17 es parcial por hotel; CA-18 tiene evidencia local completa sobre esta base. MAP-327 ya está integrado; MAP-326, MAP-234 y MAP-248 siguen condicionando la aceptación integral. Los checks y la captura del PR se verifican después del push.
- Antes del push, `origin/main` avanzó a `e7f629df` con cambios solo en `distribution-editor.spec.ts`, `floor-editor.spec.ts` y notas de HU-4.01. Se integró mediante merge `ed57c471`, sin conflicto y sin ampliar el diff de ocho archivos. Las dos pruebas afectadas pasaron **4/4** en Console desktop/tablet. `pnpm check` se repitió sobre esta base con código 0 e incluyó las 961 pruebas frontend, builds, contrato y backend. La rama remota MAP-328 continuaba en `54b05b12`; la suite global y `be:it` de `57e6c27` conservan validez porque este avance no cambió código de ejecución ni pruebas backend.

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

### MAP-328 — Sincronización del PR #92 con `main` (16/12/2026)

- `origin/main` avanzó cuatro commits hasta `690596da`, incluidos MAP-326, la respuesta del editor y una espera de navegación del E2E de pago. Se integró mediante merge en el worktree de entrega; el checkout original y sus archivos sin seguimiento permanecieron intactos.
- Conflictos: en `payment-live/flow.spec.ts` se conservó la espera exacta por ruta de `main`, equivalente a la aserción de MAP-328; en este `tasks.md` se conservaron completas las notas de MAP-326 y MAP-328. La plantilla del editor se combinó automáticamente, manteniendo el identificador de elemento de MAP-328 y los paneles responsivos de `main`.
- Cliente API regenerado (218 archivos ignorados por Git), typecheck E2E aprobado y `git diff --check` limpio. El primer `pnpm check` pasó frontend (626 Console, 174 Public Web, 190 libs), builds y contrato, pero falló en dos inicializaciones de Testcontainers porque Docker estaba detenido. Tras arrancarlo, la repetición terminó con código 0, incluido backend (`BUILD SUCCESSFUL`). No se repitieron suites completas de integración ni E2E; los resultados anteriores se mantienen identificados por su base.
- El diff frente a `main` conserva exactamente los ocho archivos de MAP-328. La verificación remota y la nueva evidencia visual corresponden al desarrollador después del push; las casillas de CI y captura del PR quedan pendientes.
