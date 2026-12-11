export { MAP_ENGINE, type MapEnginePort } from './lib/map-engine.port';
export {
  LAYOUT_VACIO,
  TYPE_DEFAULTS,
  type ElementState,
  type MapLayout,
  type MapLayoutKind,
  type Point,
  type RoomAppearance,
  type SectorPlacement,
  type Size,
  type SpaceAvailability,
  type SpaceElement,
  type SpaceElementId,
  type SpaceElementType,
} from './lib/map-layout.model';
export { constrainPlacement, placementFits } from './lib/map-geometry';
export {
  DEFAULT_ROOM_APPEARANCE,
  normalizeLayoutStyle,
  withElementFinish,
  type ElementFinish,
  type LayoutStyle,
} from './lib/layout-style';
