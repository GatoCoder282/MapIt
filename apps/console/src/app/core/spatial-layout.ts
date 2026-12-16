import type { SpaceElement } from '@mapit/api-client';
import { TYPE_DEFAULTS, type SpaceElement as LayoutElement } from '@mapit/map-engine';
import { STRINGS } from './strings';

export function mapApiElementToLayoutElement(el: SpaceElement): LayoutElement {
  const defaults = TYPE_DEFAULTS[el.type] ?? TYPE_DEFAULTS.TABLE;
  return {
    id: el.id,
    type: el.type,
    label:
      el.name ?? el.label ?? STRINGS.spaces.elements.types[el.type] + ' · ' + el.id.slice(0, 6),
    position: { x: el.x, y: el.y },
    size: { width: el.width ?? defaults.size.width, height: el.height ?? defaults.size.height },
    rotation: el.rotation ?? 0,
    state: el.state,
    capacity: el.capacity ?? null,
    reservable: defaults.reservable,
    attributes: {},
  };
}
