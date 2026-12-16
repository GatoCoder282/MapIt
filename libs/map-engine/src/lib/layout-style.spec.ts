import { describe, expect, it } from 'vitest';

import * as mapEngine from '../index';
import type { SpaceElement } from './map-layout.model';

type Finish = {
  color?: string;
  variant?: string;
  showName?: boolean;
  showCapacity?: boolean;
  labelStyle?: string;
};

type WithElementFinish = (element: SpaceElement, finish?: Finish) => SpaceElement;

type NormalizeLayoutStyle = (source?: unknown) => {
  room?: { floorColor: string; wallColor: string; floorPattern: 'plain' | 'tile' | 'wood' };
  elements: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
};

const api = mapEngine as unknown as Record<string, unknown>;

describe('layout style', () => {
  it('copies the configured finish into renderer attributes', () => {
    const element: SpaceElement = {
      id: 'table-1',
      type: 'TABLE',
      label: 'Mesa 1',
      position: { x: 10, y: 20 },
      size: { width: 80, height: 80 },
      rotation: 0,
      state: 'AVAILABLE',
      capacity: 4,
      reservable: true,
      attributes: { existing: 'kept' },
    };

    const withElementFinish = api['withElementFinish'] as WithElementFinish | undefined;
    const result = withElementFinish?.(element, {
      color: '#ff0000',
      variant: 'oval',
      showName: false,
      showCapacity: false,
      labelStyle: 'outline',
    });

    expect(result).toEqual({
      ...element,
      attributes: {
        existing: 'kept',
        finishColor: '#ff0000',
        finishVariant: 'oval',
        boardColor: '',
        boardMaterial: '',
        boardEdge: '',
        chairStyle: '',
        chairArms: false,
        showMapName: false,
        showMapCapacity: false,
        mapLabelStyle: 'outline',
      },
    });
  });

  it('normalizes room defaults and discards unsupported appearance fields', () => {
    const normalizeLayoutStyle = api['normalizeLayoutStyle'] as NormalizeLayoutStyle | undefined;

    const result = normalizeLayoutStyle?.({
      room: { floorColor: '#123456', unsupported: 'ignored' },
      elements: {
        'table-b': { variant: 'round' },
        'table-a': { color: '#ffffff', unsupported: 'ignored' },
        'table-c': { showName: false, showCapacity: true, chairArms: true },
      },
    });

    expect(result).toEqual({
      room: {
        floorColor: '#123456',
        wallColor: '#202d34',
        floorPattern: 'plain',
      },
      elements: {
        'table-a': { color: '#ffffff' },
        'table-b': { variant: 'round' },
        'table-c': { showName: false, showCapacity: true, chairArms: true },
      },
    });
  });
});
