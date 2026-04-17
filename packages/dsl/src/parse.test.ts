import { describe, expect, it } from 'vitest';
import { parse } from './index';

describe('dsl/parse', () => {
  it('parses shapes and edges', () => {
    const { scene, issues } = parse(`
      # a tiny flow
      shape a rect Frontend
      shape b rect API
      shape c ellipse DB

      edge a -> b calls
      edge b -> c queries
    `);
    expect(issues).toEqual([]);
    expect(Object.keys(scene.shapes)).toHaveLength(3);
    expect(Object.keys(scene.connectors)).toHaveLength(2);
  });

  it('reports unknown kinds', () => {
    const { issues } = parse('shape x hexagon nope');
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain('unknown shape kind');
  });

  it('reports unknown edge endpoints', () => {
    const { issues } = parse(`
      shape a rect
      edge a -> zzz
    `);
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain('unknown shape');
  });

  it('ignores comments and blanks', () => {
    const { scene, issues } = parse('\n\n# nothing\n\n');
    expect(issues).toEqual([]);
    expect(Object.keys(scene.shapes)).toHaveLength(0);
  });
});
