import type { RoomAppearance, SpaceElement } from './map-layout.model';

/** Acabado visual configurable por elemento. No contiene estado operativo. */
export interface ElementFinish {
  readonly color?: string;
  readonly variant?: string;
  readonly preset?: string;
  readonly boardColor?: string;
  readonly boardMaterial?: string;
  readonly boardEdge?: string;
  readonly chairStyle?: string;
  readonly chairArms?: boolean;
  readonly showName?: boolean;
  readonly showCapacity?: boolean;
  readonly labelStyle?: string;
  readonly labelPosition?: 'top' | 'center' | 'bottom';
  readonly seatColor?: string;
  readonly visualScale?: 'small' | 'medium' | 'large';
  readonly fillOpacity?: number;
  readonly cornerRadius?: number;
  readonly zoneBorder?: 'solid' | 'dashed' | 'none';
  readonly zoneBorderColor?: string;
}

export interface LayoutStyle {
  readonly room?: RoomAppearance;
  readonly elements: Readonly<Record<string, ElementFinish>>;
}

export const DEFAULT_ROOM_APPEARANCE: RoomAppearance = {
  floorColor: '#f1dfcd',
  wallColor: '#202d34',
  floorPattern: 'plain',
};

const ELEMENT_FINISH_FIELDS = [
  'color',
  'variant',
  'preset',
  'boardColor',
  'boardMaterial',
  'boardEdge',
  'chairStyle',
  'chairArms',
  'showName',
  'showCapacity',
  'labelStyle',
  'labelPosition',
  'seatColor',
  'visualScale',
  'fillOpacity',
  'cornerRadius',
  'zoneBorder',
  'zoneBorderColor',
] as const satisfies readonly (keyof ElementFinish)[];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Normaliza apariencia externa y descarta campos no soportados. */
export function normalizeLayoutStyle(source?: unknown): LayoutStyle {
  const input = isRecord(source) ? source : {};
  const roomInput = isRecord(input['room']) ? input['room'] : undefined;
  const elementsInput = isRecord(input['elements']) ? input['elements'] : {};
  const elements: Record<string, ElementFinish> = {};

  for (const id of Object.keys(elementsInput).sort()) {
    const settings = elementsInput[id];
    if (!isRecord(settings)) continue;
    const finish: Record<string, unknown> = {};
    for (const field of ELEMENT_FINISH_FIELDS) {
      const value = settings[field];
      if (value !== undefined && value !== null && isElementFinishValue(field, value)) {
        finish[field] = value;
      }
    }
    if (Object.keys(finish).length) elements[id] = finish;
  }

  if (!roomInput) return { elements };
  const floorPattern = roomInput['floorPattern'];
  return {
    room: {
      floorColor: asString(roomInput['floorColor']) ?? DEFAULT_ROOM_APPEARANCE.floorColor,
      wallColor: asString(roomInput['wallColor']) ?? DEFAULT_ROOM_APPEARANCE.wallColor,
      floorPattern: floorPattern === 'tile' || floorPattern === 'wood' ? floorPattern : 'plain',
    },
    elements,
  };
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

function isElementFinishValue(
  field: keyof ElementFinish,
  value: unknown,
): value is NonNullable<ElementFinish[keyof ElementFinish]> {
  if (field === 'chairArms' || field === 'showName' || field === 'showCapacity') {
    return typeof value === 'boolean';
  }
  if (field === 'fillOpacity' || field === 'cornerRadius') {
    return typeof value === 'number';
  }
  if (field === 'labelPosition') {
    return value === 'top' || value === 'center' || value === 'bottom';
  }
  if (field === 'visualScale') {
    return value === 'small' || value === 'medium' || value === 'large';
  }
  if (field === 'zoneBorder') {
    return value === 'solid' || value === 'dashed' || value === 'none';
  }
  return typeof value === 'string';
}

/** Aplica el acabado configurado a los atributos que consume el renderizador. */
export function withElementFinish(element: SpaceElement, finish?: ElementFinish): SpaceElement {
  if (!finish) return element;
  const {
    color,
    variant,
    boardColor,
    boardMaterial,
    boardEdge,
    chairStyle,
    chairArms,
    showName,
    showCapacity,
    labelStyle,
  } = finish;
  return {
    ...element,
    attributes: {
      ...element.attributes,
      finishColor: color ?? '',
      finishVariant: variant ?? '',
      boardColor: boardColor ?? '',
      boardMaterial: boardMaterial ?? '',
      boardEdge: boardEdge ?? '',
      chairStyle: chairStyle ?? '',
      chairArms: chairArms ?? false,
      showMapName: showName ?? true,
      showMapCapacity: showCapacity ?? true,
      ...(labelStyle ? { mapLabelStyle: labelStyle } : {}),
      ...(finish.labelPosition ? { mapLabelPosition: finish.labelPosition } : {}),
      ...(finish.seatColor ? { seatColor: finish.seatColor } : {}),
      ...(finish.visualScale ? { visualScale: finish.visualScale } : {}),
      ...(finish.fillOpacity !== undefined ? { fillOpacity: finish.fillOpacity } : {}),
      ...(finish.cornerRadius !== undefined ? { cornerRadius: finish.cornerRadius } : {}),
      ...(finish.zoneBorder ? { zoneBorder: finish.zoneBorder } : {}),
      ...(finish.zoneBorderColor ? { zoneBorderColor: finish.zoneBorderColor } : {}),
    },
  };
}
