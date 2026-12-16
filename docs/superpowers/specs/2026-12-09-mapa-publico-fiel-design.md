# Diseño — Mapa público fiel al mapa administrativo

Fecha: 2026-12-09 · Alcance: `apps/public-web`, `apps/backend`, `libs/map-engine`

## Objetivo

Que el paso **«Elegir espacio»** del portal público renderice el mismo plano configurado en
Administración (geometría, forma/acabado, nombres, orientación) y que los estados de
disponibilidad se actualicen en vivo sin recargar.

## No objetivos

- No rediseñar el editor de mapas ni el monitor operativo.
- No cambiar las reglas de reserva ni el motor de mapa (`MapEnginePort`).
- No crear un segundo renderer ni duplicar el mapa.
- No exponer al público datos operativos (clientes, ocupación en vivo, costes).

## Diagnóstico (causas, no síntomas)

1. La proyección pública no devuelve la apariencia: el acabado por elemento vive en
   `sector.appearance` (jsonb) y `JdbcPublicAvailabilityMapRepository` solo proyecta geometría y
   `availability`. `publicMapLayout` fija `attributes: {}`, así que Konva no recibe
   `finishVariant`/colores.
2. `konva-map-engine.ts` omite el mobiliario (`syncFurnitureFallback`) cuando el elemento trae
   `availability` → las mesas se dibujan como rectángulos blancos sobre fondo blanco: el mapa
   «vacío» de la captura.
3. `paintElement` pinta `AVAILABLE` con trazo pizarra neutro; la leyenda pública promete
   verde/amarillo/gris.
4. `public-web` no se suscribe a ningún canal. `RealtimeClient` exige JWT de staff y el
   interceptor STOMP solo autoriza `/topic/establishments/**` a staff; el único destino anónimo
   es `/topic/reservations/{id}/payments`.
5. `MAP_ENGINE` es singleton de app (`provideKonvaMapEngine()` en `app.config.ts`) y `mount()`
   destruye el stage anterior → hoy no pueden convivir el mapa inline y el ampliado.

## Diseño

### 1. Contrato y backend — fidelidad completa

- `PublicMapSector` expone `appearance` (schema `SectorAppearance` ya existente en el contrato,
  el mismo que consume la consola): acabado por elemento + fondo de sala. Solo campos visuales.
- `JdbcPublicAvailabilityMapRepository` selecciona `sector.appearance` y lo proyecta.
- El resto del contrato no cambia: `establishmentId` ya viaja en `PublicAvailabilityMap`.

### 2. Mapper compartido en `libs/map-engine`

- Se mueven `withElementFinish` y `normalizeLayoutStyle` (y `DEFAULT_ROOM_APPEARANCE`) desde
  `apps/console/src/app/core/spatial-layout.ts` a `libs/map-engine`, con tipos propios de la lib
  (sin depender de `api-client`). La consola los importa desde la lib; se queda allí
  `mapApiElementToLayoutElement`, que sí usa el cliente generado.
- `publicMapLayout` pasa `appearance.elements[id]` a `withElementFinish` y `appearance.room` a
  `layout.appearance`.
- `layout.vertical` se deja **sin definir**, igual que en la consola: el catálogo de sprites elige
  el mismo recurso en ambos casos (si se definiera, el público elegiría sprites por vertical y
  se apartaría del plano de Administración).
- La consola y el público terminan usando **el mismo** modelo `SpaceElement` y el mismo
  acabado: una sola lógica de renderizado.

### 3. Adaptador Konva — cambio mínimo, sin regresión en consola

- `syncFurnitureFallback`: dibujar mobiliario también cuando el elemento trae `availability`.
  La consola nunca fija `availability` (usa `state`), así que no cambia.
- `paintElement`: si hay `availability`, el trazo usa `paintState(el)` → verde (disponible),
  ámbar (reservado), gris (no disponible). Sin `availability` el comportamiento actual se mantiene
  intacto (consola).
- Etiquetas y capacidad ya respetan `showMapName` / `showMapCapacity` del acabado: con (1) y (2)
  el plano público queda igual al de Administración.

### 4. Vista ampliada

- Segundo `mp-public-map` dentro de un `<dialog>` nativo, con el **mismo** `layout` y el mismo
  `selectedElementId` del store → la selección es la misma en lista, mapa inline y mapa ampliado.
- Motor por instancia: `providers: [provideKonvaMapEngine()]` en `PublicMap` (el provider raíz
  sigue sirviendo al resto de la app). Así los dos lienzos coexisten sin destruirse.
- Apertura con botón sobre el mapa; cierre con `Esc` y botón; foco devuelto al mapa inline;
  en móvil, a pantalla completa. Sin crear un mapa nuevo: es el mismo componente y los mismos
  datos.

### 5. Tiempo real público

- Destino nuevo, **solo público**: `/topic/establishments/{establishmentId}/availability`.
  `RealtimeDestination.parse` no lo reconoce (2 segmentos) → el staff no puede suscribirse.
- `CONNECT` anónimo con cabeceras `tenantSlug` + `establishmentSlug`: el backend resuelve el
  establecimiento y lo ata a la sesión; esa sesión solo puede suscribirse a su propio destino.
- Publicación: `RealtimeOutboxDispatcher` envía la fila de outbox existente también al destino
  público. Sin lógica de negocio nueva y sin datos de clientes en el payload: los tres eventos que
  llegan ya son PII-free (`reservation.created.v1`, `reservation.updated.v1` —cancelar, confirmar,
  check-in— y `space-element.state.changed.v1`), con `eventId`, `eventType`, `establishmentId` y,
  en el último, `spaceElementId` + `state`.
- Cliente público: adaptador STOMP propio (patrón de `PublicPaymentApi`), con kill switch
  `realtime.websocket`. Al recibir un evento **reconsulta el mapa** (debounce): el estado lo
  sigue calculando el backend, nunca el cliente. Al reconectar, reconsulta también.
- Sin flag o sin socket, el mapa sigue funcionando por HTTP (degradación, noSimulación).

### 6. Verificación

- Unit: mapper de apariencia → `attributes`; layout público; store (reconsulta al evento);
  adaptador (mobiliario + color de estado); backend (proyección de apariencia, autorización del
  destino público, aislamiento por establecimiento).
- E2E (un flujo): el plano público coincide en geometría con el configurado en consola; una
  reserva creada/cancelada en consola cambia el estado en el portal sin recargar; la vista
  ampliada conserva la selección.

## Riesgos

- El payload de apariencia es solo estilo: verificado en el contrato, `SectorAppearance` solo
  contiene `room` (colores del suelo/pared) y `elements` (color, variante, tablero, sillas,
  etiqueta, opacidad, borde). No hay nada operativo en él.
- El canal público se ata a un establecimiento por slug; nunca se acepta un `establishmentId`
  sin resolver contra el slug.

## Fuera de alcance

- Composición de planta (sectores colocados sobre el canvas del piso): el selector piso+sector
  ya limita al sector y el plano público sigue la **vista de sector** del editor.
- Rediseño visual del portal, nuevos estados o nuevos textos de negocio (solo los textos
  necesarios para «ampliar» / «cerrar», en los tres catálogos).
