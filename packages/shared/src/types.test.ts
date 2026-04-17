import { describe, expect, it } from 'vitest';
import { DEFAULT_SHAPE_STYLE, emptyScene } from './types';
import { makeId } from './id';

describe('shared types', () => {
  it('emptyScene returns a blank scene', () => {
    const s = emptyScene();
    expect(s.shapes).toEqual({});
    expect(s.connectors).toEqual({});
    expect(s.order).toEqual([]);
  });

  it('DEFAULT_SHAPE_STYLE has sensible defaults', () => {
    expect(DEFAULT_SHAPE_STYLE.fontSize).toBeGreaterThan(0);
    expect(DEFAULT_SHAPE_STYLE.strokeWidth).toBeGreaterThan(0);
  });

  it('makeId produces unique prefixed ids', () => {
    const a = makeId('shape');
    const b = makeId('shape');
    expect(a).not.toEqual(b);
    expect(a.startsWith('shape_')).toBe(true);
  });
});
