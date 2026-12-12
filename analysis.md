# Analysis: Mapa administrativo - Operaciones/Monitor y Editor

## Implementación de Referencia en `apps/console`

### 1. Mapa Editor (`apps/console/features/map-editor/`)

#### Modelo `SpaceElement` (desde `@mapit/map-engine`)

```typescript
export interface SpaceElement {
  readonly id: SpaceElementId; // string UUID
  readonly type: SpaceElementType; // 'TABLE' | 'BAR' | 'SECTOR_ZONE' | 'STAGE' | 'SEAT' | 'ROOM' | 'DECOR'
  readonly label: string;
  readonly position: Point; // { x, y }
  readonly size: Size; // { width, height }
  readonly rotation: number; // grados
  readonly state: ElementState; // 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'CLEANING' | 'OUT_OF_SERVICE'
  readonly availability?: SpaceAvailability;
  readonly capacity: number | null; // null para decoración
  readonly reservable: boolean;
  readonly attributes: Readonly<Record<string, string | number | boolean>>; // attrs por plantilla
}
```

#### Componentes clave

| Componente                       | Ruta                            | Descripción                                                                                                                                                                    |
| -------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MapEditorCanvasComponent`       | `ui/map-editor-canvas.ts`       | Canvas Vu/Konva wrapper usando `MAP_ENGINE` injection token. Proporciona `setEditable`, `setLayoutFinish`, eventos de drag/click/resize/rotate.                                |
| `MapEditorPageComponent`         | `ui/map-editor-page.ts`         | Container principal. Efectos: mount port, manejar zona/selector, shortcuts (undo/redo/copy/paste), preview mode, save template. Usa `zoneSnapshot` para modo zona.             |
| `ElementPropertiesCardComponent` | `ui/element-properties-card.ts` | Card detallada: metadatos (label/capacity), posición (x/y), tamaño (width/height), rotación (step 15°). Emite `applyMetadataDraft` / `applyGeometryDraft`.                     |
| `ElementLibraryComponent`        | `ui/element-library.ts`         | Paleta de arrastre: catálogo por tipo vertical (RESTAURANT, NIGHTCLUB, HOTEL, EVENT_HALL). Modelos con `arrangement` (filas/columnas/gap). `dragStarted` / `inserted` outputs. |
| `LayoutStyleComponent`           | `ui/layout-style.ts`            | Editor de apariencia por sector (suelo/pared/patrón).                                                                                                                          |
| `FloorSetupGuide`                | `floor-setup-guide.ts`          | Guía de configuración de planta.                                                                                                                                               |

#### Estado del Store (`map-editor-store.ts`)

- **Selecction**: `selectedId`, `selectedElement`, `selectedElementPosition` (usa drag coords si arrastre activo)
- **Sector**: `sectorId`, `sectors`, `floors`, `floorLayouts`, `sectorSize`, `sectorName`
- **Layout**: `_layout` (MapLayout con elements, size, schemaVersion, kind), `_appearance`, `_metadata` (Record<string, SpaceElement>)
- **Acciones**: `selectElement`, `dragElement`, `updateElementPositionLocal`, `rotateElement`, `resizeElement`, `createElementFromDrop`, `createArrangement`, `saveElementMetadata`, `deleteElement`, `saveChanges`, `discardChanges`
- **Undo/Redo**: Stacks de `DraftSnapshot` (layout + metadata + appearance)
- **Validaciones**: `dirty`, `canEdit`, `canEditMetadata`, `isCurrentSector`, `isCurrentScope`

#### Flujo de operaciones principales

1. **Cargar sector**: `loadSector(sectorId)` → lista elementos, establece `_layout`, `_metadata`, `_appearance`, `baselineSize/Appearance`
2. **Arrastre**: `port.onDragMove` → `store.updateElementPositionLocal` → `store.dragElement` (coords en tiempo real)
3. **Soltar**: `port.onResizeEnd` / `port.onDragEnd` → `store.resizeElement` / `store.dragElement` → guarda geometry
4. **Rotar**: `port.onRotateEnd` → `store.rotateElement` → guarda rotation
5. **Metadatos**: `saveElementMetadata` → actualiza label/capacity en `_metadata` y `_layout.elements[].label/capacity`
6. **Guardar**: `saveSectorDimensions` / `saveChanges` → API `saveSectorLayout` con concurrencia optimista (etiquetas `updatedAt`)

### 2. Mapa Operaciones/Monitor (`apps/console/features/operations/`)

#### Store `SpaceMonitorStore`

- **Contexto**: `establishment` (desde `EstablishmentContext`), `floors`, `sectors`, `selectedId`
- **Layout operacional**: `layout` computed - combina `snapshot` (elements + realtime updates) con estados reservados
- **Estados MONITOR_STATES**: `['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING', 'OUT_OF_SERVICE']`
- **Counts**: conteo por estado de elementos reservables
- **Selection**: `selectedId`, `selected`, `selectedReservation`
- **Realtime**: `realtime.subscribeEstablishment` con `auditTime(80ms)` para debounce
- **Quick booking**: `availableQuickElements`, `QuickReservationStore`, `ReservationDetailsStore`

#### Componentes clave

| Componente                  | Ruta                          | Descripción                                                                                                                                                             |
| --------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SpaceMonitor`              | `ui/space-monitor.ts`         | Monitor operativo. Panels: `table`, `operations`, `quick`. Eventos de puntero/teclado. `inspectPointer` / `inspectKey` para hover/navigation. `locate` para navigation. |
| `SpaceMonitorPanel`         | `ui/space-monitor-panel.scss` | Estilos del panel con responsive containers (`@container`). State chips con colores por estado.                                                                         |
| `QuickReservationComponent` | `ui/quick-reservation.ts`     | Formulario de reserva rápida con validación de teléfono, capacidad, disponibilidad.                                                                                     |
| `ReservationDetails`        | `ui/reservation-details.ts`   | Detalle de reserva con check-in/check-out actions.                                                                                                                      |

#### Flujo operativo

1. **Locate table**: `locate(item)` → `store.locate` → `floorChoice` / `sectorChoice` / `selectedId` updates
2. **Inspect pointer**: `inspectPointer` → `port.elementAtViewport` → preview card posición (izquierda/derecha del canvas)
3. **Select element**: `selectElement(id)` → `store.selectedId.set` → panel navigation
4. **Update state**: `updateSelectedState(state)` → `updateState(sectorId, elementId, expectedState, state)` → API `updateSpaceElementState`
5. **Quick reservation**: `searchQuick` → `data.refresh` → `checkAvailability` → `submit` (con customer lookup via `PeopleService`)

### 3. Reutilización desde `public-web` - Componentes y Libs Reutilizables

#### ✅ Libs compartidas que SÍ se pueden reutilizar

| Lib/Type                      | Ubicación                          | Qué proporciona                                                                                                                    | Riesgo de reuso                                             |
| ----------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `@mapit/map-engine`           | `libs/map-engine/src/index.ts`     | `SpaceElement`, `SpaceElementType`, `Size`, `Point`, `ElementState`, `TYPE_DEFAULTS`, `LAYOUT_VACIO`, `MapLayout`, `MapEnginePort` | **Nulo** - es lib compartida, depende solo de tipos puros   |
| `@mapit/ui-kit`               | `libs/ui-kit/`                     | `ElementTypeIconComponent`, tokens CSS, componentes presentacionales puros                                                         | **Nulo** - presentacional, no tiene conocimiento de dominio |
| `@mapit/i18n`                 | `libs/i18n/`                       | `I18nService`, pipes de fecha/número con locale                                                                                    | **Nulo** - i18n puro                                        |
| `STRINGS` (`core/strings.ts`) | `apps/console/src/core/strings.ts` | Catálogos de strings (aunque public-web tiene el suyo)                                                                             | **Medio** - strings pueden diferir entre consola y público  |

#### ⚠️ Cuidado con estos imports

| Patrón                                                          | Problema                                | Solución                                                     |
| --------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------ |
| Importar stores console (`MapEditorStore`, `SpaceMonitorStore`) | Viola "libs no importan de apps/"       | Extraer solo los tipos/intes needed, no los stores completos |
| Importar `konva` directamente                                   | ESLint rule prohibits it                | Usar siempre `MAP_ENGINE` injection token                    |
| Importar `api-client` en ui-kit                                 | Violates "ui-kit no importa api-client" | Nunca hacer esto                                             |

#### 📦 Componentes potenciales para public-web

**Componentes puros (sin estado propietario):**

1. **`ElementTypeIconComponent`** (`@mapit/ui-kit`) - Icono por tipo de elemento. Requiere `@mapit/ui-kit` y tipos `SpaceElementType`.

2. **`SPACE_ELEMENT_TYPES` / `TYPE_DEFAULTS`** - Tamaños y capacidades por tipo. Public-web ya usa algunos en `availability-store.ts` y `catalog-store.ts`.

3. **Strings del catálogo** - `STRINGS.spaces.elements.types`, `STRINGS.spaces.editor.catalog.*` - aunque public-web tiene su propio catálogo de strings.

4. **`MapEnginePort`** - El puerto del motor. Public-web podría inyectarlo igual que console, pero necesitaría su propio adaptador renderizador.

**Componentes con estado (NO reutilizar directamente):**

- `MapEditorPageComponent` - Tiene store propio, contexto operacional, flags de feature
- `SpaceMonitorComponent` - Requiere `SpaceMonitorStore` con realtime, `EstablishmentContext`, feature flags `operations.space-monitor`
- `ElementPropertiesCardComponent` - Tiene `MapEditorStore` injectado, validaciones `canEditMetadata`, `busy/loading`
- `ElementLibraryComponent` - Depende de `MapEditorStore`, `EstablishmentContext`, catálogo por establecimiento

### 4. Riesgos yConsideraciones de Reuso

#### Riesgos principales

1. **Contexto operativo diferente**: `public-web` es anónimo/sin sesión JWT, `console` requiere JWT y `EstablishmentContext`. Los components asumen contexto staff.

2. **Feature flags**: `console` usa `flags.isEnabled('operations.space-monitor')`, `public-web` no tiene ese flag definido.

3. **Rutas y navegación**: `console` usa rutas `/spaces/editor/:sectorId?floorId=...`, `public-web` tiene su propia navegación (`/reservas`, `/disponibilidad`).

4. **Seteo de `MAP_ENGINE`**: Ambos usan `MAP_ENGINE` injection token, pero el proveedor real diferirá (diferentes adaptadores Konva/Seats.io por entorno).

5. **Estados de elemento**: `public-web` usa `SpaceElementState` idéntico, pero las lógicas de transición y validaciones difieren.

#### Recomendaciones

1. **Reusar tipos puros** desde `@mapit/map-engine`:
   - `SpaceElement`, `SpaceElementType`, `Size`, `Point`, `ElementState`
   - `TYPE_DEFAULTS` para tamaños/capacidades por defecto
   - Estos son seguros porque son tipos de datos sin comportamiento

2. **Reusar componentes presentacionales** desde `@mapit/ui-kit`:
   - `ElementTypeIconComponent` para mostrar tipos de elementos
   - Tokens CSS para consistencia visual

3. **No reusar stores ni containers**: Extraer solo la lógica de mapeo/transformación que necesite public-web y implementarla en sus own stores/modelos.

4. **Strings propias**: public-web ya tiene su propio catálogo `STRINGS` en `core/strings.ts`. No imports strings de console.

5. **Considerar creación de lib compartida** si public-web necesita lógica de elementos espaciales que no dependa de EstablishmentContext ni JWT.

### 5. Resumen de hallazgos

**Implementación reference overview:**

- **SpaceElement model**: Definido en `libs/map-engine`, usado por ambas features console
- **Editor**: `MapEditorStore` con signals puros + `MapEnginePort` para render. Components: canvas + properties card + library + layout style.
- **Monitor**: `SpaceMonitorStore` con realtime STOMP + layout operational + estados + quick reservation flow. Component: space-monitor con panels.
- **Shared libs**: `@mapit/map-engine` (types + defaults), `@mapit/ui-kit` (presentacional), `@mapit/i18n`
- **Boundaries respected**: console→libs, public-web→(maybe) libs, never apps-cross-imports

**What public-web can safely reuse:**

- `@mapit/map-engine` types and `TYPE_DEFAULTS`
- `@mapit/ui-kit` presentacional components (iconos, tokens)
- `@mapit/i18n` pipes and preference

**What MUST NOT be reused directly:**

- Any console store (`MapEditorStore`, `SpaceMonitorStore`, etc.)
- Any console component with injected stores or feature flags
- `konva` directly (use `MAP_ENGINE` token instead)
- `api-client` from console context

**Upgrade path for public-web**: If public-web needs map editing capabilities, should create its own features using the shared types, not port console components directly.
