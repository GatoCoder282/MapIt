# HU-4.01 — Tareas

> Se generan desde `plan.md`. Cada tarea debe ser **ejecutable y verificable**:
> al terminarla, algo observable cambia (un test pasa, un endpoint responde).
> Fases E1–E6 del plan §10.

## Orden de ejecución

- [x] **T1 — Contrato (E1).** ✅ `openapi.yaml`: GET/PUT layouts, duplicar, DELETE
      elemento, schemas extendidos. `api:lint`/`api:gen`/`api:check` verdes.

- [x] **T2 — Migración (E1).** ✅ V18 aplica limpio (`db:info` la muestra Success);
      `docs/db/mapit.dbml` actualizado; backfill en grilla determinista.

- [x] **T3 — Dominio (E1/E4/E5).** ✅ `Placement`/`Geometry` con invariantes;
      `Floor.resizeCanvas`, `Sector.moveTo`/`resize`; proyecciones `FloorLayout`/
      `SectorLayout` + puerto `LayoutQueryRepository`. Tests de dominio verdes (26/26).

- [x] **T4 — Casos de uso (E1/E3/E4/E5).** ✅ `GetFloorLayout`, `SaveFloorLayout`,
      `SaveSectorLayout`, `DuplicateSector`, `DeleteSpaceElement` (+ excepciones).
      `LayoutUseCasesTest` 12/12 en verde con puertos en memoria.

- [x] **T5 — Adaptadores (E1/E3/E4/E5).** ✅ Entidades JPA con columnas nuevas,
      lectura agregada por composición de puertos, `FloorLayoutController` /
      `SectorLayoutController`, DELETE con guarda de reservas, wiring en bootstrap
      (`SpacesWiring`), problem types nuevos. `FloorLayoutApiIntegrationTest` 5/5.

- [x] **T6 — Aislamiento tenant (E5).** ✅ En aplicación: otro tenant → 404
      (duplicado y lectura). En BD: las columnas nuevas heredan RLS de `floor`/`sector`
      (sin tabla nueva, regla §5 del plan — no se abre superficie de aislamiento nueva).

- [x] **T7 — map-engine (E2/E3).** ✅ `MapLayout.kind` + `SectorPlacement` + eventos
      (`onSectorDragEnd/RotateEnd/Click/onExternalDrop`), sector como `Konva.Group`
      compuesto, transformer solo-rotación. `pnpm fe:typecheck` ✓.

- [x] **T8 — ViewModel (E2/E3/E4).** ✅ `floor-editor-store` (lotes + conflictos 409 +
      duplicado desde biblioteca) y extensión de `map-editor-store` (dimensiones reales,
      `createElementFromDrop`, `deleteElement`). Vitest 33/33.

- [x] **T9 — UI y rutas (E2/E3/E5).** ✅ `floor-editor-page` + ruta
      `/spaces/floors/:floorId/editor`, biblioteca con drag & drop, navegación cruzada
      sector↔planta, strings nuevas. ~~flag `map-editor.floor`~~ **sin flag** (D-6
      revertida en ejecución: página nueva sin riesgo; la flag añadía un punto de fallo).

- [x] **T10 — E2E (E6).** `apps/e2e/tests/console/floor-editor.spec.ts` verde contra el
      stack real (12.8s): login de tenant creado por API + activación Mailpit → planta
      con lienzo → biblioteca de sectores → duplicado (POST 201) → editor del sector →
      recarga persiste. Seeding con el JWT del tenant nuevo (sin el header caía al
      fallback demo y el layout devolvía 404 — aprendizaje registrado abajo).

- [x] **T11 — Cierre (E6).** `pnpm check` completo ✓; CA marcados en `spec.md`;
      C-1 corregida en `specs/CU-06-editor-visual-elementos/spec.md`; nota de progreso en
      ADR-0006; ~~`map-editor.floor` con fecha de retiro~~ retirada pre-merge (D-6).

## MAP-325 — Continuidad de la prueba de usabilidad

- [x] Verificar selección y cambios de posición, tamaño y rotación en un sector con backend real.
- [x] Verificar los valores guardados por API y tras recargar el editor.
- [x] Verificar conservación del borrador tras un error de guardado, recuperación y navegación entre plantas y sectores.
- [x] Registrar evidencia y distinguir las verificaciones por campos de propiedades de la manipulación directa del lienzo.
- [ ] Confirmar los checks del PR cuando exista y adjuntar la captura según `ticket-delivery`.

## Notas de ejecución

> Decisiones tomadas sobre la marcha (registradas también en el ledger
> `.superpowers/sdd/HU-4.01-…/progress.md`).

- **Tamaños y rotaciones con AABB:** un sector rotado 45° no cabe sólo por caber sin
  rotar. `Placement.fitsIn` usa la caja envolvente rotada (misma f forma que el clamping
  del adaptador Konva); el IT `guardar_layout_mueve…` usa rotation=0 porque con 45° un
  sector 800×600 no cabe en un lienzo 1600×900. Dominio correcto, expectativa ajustada.
- **Fakes en `LayoutUseCasesTest`:** el repositorio en memoria reordena al guardar
  (removeIf+add); las aserciones buscan por id, no por índice.
- **`GeometryTest` corregido del lado del test, no del código:** una caja 100×50 en
  (100,0) cabe exactamente en 200×200 (borde incluido).
- **FK `reservation.created_by`:** referencia `app_user(tenant_id, id)` — el IT siembra el
  usuario antes de crear reservas.
- **Puerto cross-módulo:** `SpaceElementReservationLookup` lo cablea `bootstrap` sobre
  `ReservationAvailabilityRepository` (regla: los módulos no se importan entre sí).
- **Duplicado y colocación:** la copia nace en el origen y la vista la coloca en el punto
  del drop guardando de inmediato (una operación visible, un solo guardado).
- **Compatibilidad de constructores:** `Sector`/`Floor` viejas llamadas siguen compilando:
  los constructores existentes delegan a los nuevos con defaults (nadie tuvo que tocar
  HU-2.03/CU-05 para que esto entrara).
- **Editor bloqueado tras un 409 por reservas activas:** ese 409 sólo lo lanza
  `SaveSectorLayoutUseCase` cuando el payload trae la mesa en `deletedElements` (la
  reserva sigue anclada a su `space_element.id`, RN-1). El editor quitaba la mesa del
  lienzo al borrarla y mantenía la baja pendiente, de modo que _todo_ guardado posterior
  repetía el mismo 409 y el editor quedaba inservible («no deja guardar»). Ahora, ante
  ese 409, el store restituye las mesas rechazadas (con su estado del servidor y su
  acabado) y el mensaje lo explica; el resto del borrador se conserva y se vuelve a
  guardar. Copiar/pegar nunca copia el estado operativo: lo pegado nace DISPONIBLE
  (RN-9). Evidencia: `map-editor-store.spec.ts` (store) y
  `apps/e2e/tests/console/map-editor-reservations.spec.ts` (E2E con reserva real).

## Sobre el alcance real vs. el plan

- El editor de sector sigue guardando **por elemento** con debounce (RN-7 fallback fino);
  el guardado por lotes cubre la **planta**. El PUT por lotes del sector existe y puede
  adoptarse después sin tocar el contrato.
- La biblioteca del sector arrastra `tpl:<id>` y `base:<TYPE>`; la de la planta arrastra
  `sector:<id>` (duplicado). Todo persiste, nada depende de recarga silenciosa.
- Fueron explícitamente fuera y quedaron registrados: `label` de mesa (D-4),
  `TYPE_DEFAULTS` en backend (D-5), polígono de planta (D-2).

### Editor y monitoreo de la Console

La vista de sector edita borradores de geometría con deshacer/rehacer y guarda en una transacción versionada mediante el endpoint de layout existente. La cámara transforma drops y arrastres entre coordenadas del viewport y del modelo. Los campos de nombre y aforo conservan su endpoint separado.

### MAP-325 — Pruebas reales del editor

[MAP-325](https://matiasmv2005.atlassian.net/browse/MAP-325) continúa la prueba de
usabilidad de [MAP-201](https://matiasmv2005.atlassian.net/browse/MAP-201).
Base de la prueba: `d33bbf0`. Console, backend, PostgreSQL 17 aislado, Unleash y
Mailpit locales. Las respuestas del backend son reales salvo la inyección
del error de guardado `500` en la prueba.

| Flujo                 | Pasos y resultado observado                                                                                                                                                                                                                                                            | Evidencia local                                   |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Selección y geometría | Seleccionar Mesa Ventana, cambiar X a 115, ancho a 130, alto a 120 y rotación a 15°. Guardar. La API devuelve los cuatro valores y el editor conserva dimensiones y rotación al recargar.                                                                                              | `editor-geometria-recargada.png`                  |
| Gestos del lienzo     | Con la mesa seleccionada a 1672 × 941, arrastrar su centro, deshacer, arrastrar el tirador inferior derecho, deshacer y mover el tirador de rotación. El panel cambia X, ancho y ángulo respectivamente. El giro se guarda y queda confirmado por API. Prueba local con puntero (1/1). | `editor-rotacion-con-tirador.png`                 |
| Error recuperable     | Provocar un `500` en el PUT del plano al salir con cambios. El editor conserva el borrador y muestra el error, la API conserva X=120. Reintentar y comprobar X=160 y vuelta al monitoreo.                                                                                              | `editor-confirmacion.png`, `editor-monitoreo.png` |
| Plantas y sectores    | Abrir la planta B desde su ruta, copiar el sector A, pasar por el monitoreo y abrir el sector original. Volver a la planta B y recargar. El plano sigue mostrando el sector copiado y la API confirma su ubicación.                                                                    | `editor-planta-recargada.png`                     |
| Escritura concurrente | Modificar la mesa desde otra petición a la API antes de guardar el editor. Devuelve `409`, conserva el borrador X=180 y el servidor conserva X=170. Recargar sector para ver X=170.                                                                                                    | Reporte local de `distribution-editor.spec.ts`    |

- Hallazgo reproducido en datos de prueba: una reserva creada con «hora actual + 24 h» cerca
  de medianoche cruzaba el día local de restaurante y devolvía `400`, antes de abrir el editor.
  Corregido en este MAP al usar una hora diurna fija del día siguiente.
- El entorno local tenía flags de editor y monitoreo sin sembrar. `pnpm db:seed:flags` creó
  las faltantes y preservó las existentes.
- En la sede sin sectores, la prueba usaba dos scripts de inicialización que escribían la misma
  preferencia de sede. Se deja una sola inicialización y se escribe la nueva preferencia
  desde la página antes de navegar. La carga en frío tiene un plazo explícito.
- Repetir las verificaciones con `pnpm --filter @mapit/e2e exec playwright test --project=console tests/console/distribution-editor.spec.ts tests/console/floor-editor.spec.ts --workers=1`.
  Para guardar capturas fuera del repositorio, definir `MAPIT_EDITOR_QA_SCREENSHOTS`.
- Resultado local en Chromium: `distribution-editor.spec.ts` 1/1, `floor-editor.spec.ts` 1/1 y pasada de puntero 1/1, ejecutadas contra el stack real.
- La pasada de puntero comprueba cambios de geometría. No mide tiempo por fotograma,
  límites del sector ni manejo con teclado de los tiradores.
