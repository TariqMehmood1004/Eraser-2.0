import { beforeEach, describe, expect, it } from 'vitest';
import { defaultShapeFor, useEditorStore } from './store';

function resetStore() {
  useEditorStore.setState({
    scene: { shapes: {}, connectors: {}, order: [] },
    selectedIds: [],
    tool: 'select',
    viewport: { x: 0, y: 0, zoom: 1 },
    past: [],
    future: [],
  });
}

describe('editor store', () => {
  beforeEach(resetStore);

  it('addShape appends to order and returns id', () => {
    const id = useEditorStore.getState().addShape(defaultShapeFor('rect', { x: 10, y: 20 }));
    const state = useEditorStore.getState();
    expect(state.scene.order).toEqual([id]);
    expect(state.scene.shapes[id]?.kind).toBe('rect');
  });

  it('moveShapes shifts the shape position', () => {
    const store = useEditorStore.getState();
    const id = store.addShape(defaultShapeFor('rect', { x: 0, y: 0 }));
    store.moveShapes([id], 50, -25);
    const shape = useEditorStore.getState().scene.shapes[id];
    expect(shape?.position).toEqual({ x: 50, y: -25 });
  });

  it('deleteSelected removes shapes and connectors', () => {
    const store = useEditorStore.getState();
    const a = store.addShape(defaultShapeFor('rect', { x: 0, y: 0 }));
    const b = store.addShape(defaultShapeFor('rect', { x: 200, y: 0 }));
    const edgeId = store.addConnector(a, b);
    expect(edgeId).toBeDefined();
    useEditorStore.getState().select([a]);
    useEditorStore.getState().deleteSelected();
    const state = useEditorStore.getState();
    expect(state.scene.shapes[a]).toBeUndefined();
    // Connector should have been cleaned up because endpoint A is gone.
    expect(Object.keys(state.scene.connectors)).toHaveLength(0);
    expect(state.scene.order).toEqual([b]);
  });

  it('undo / redo walks history', () => {
    const store = useEditorStore.getState();
    const id = store.addShape(defaultShapeFor('rect', { x: 0, y: 0 }));
    expect(useEditorStore.getState().scene.order).toEqual([id]);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().scene.order).toEqual([]);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().scene.order).toEqual([id]);
  });

  it('zoomAt keeps cursor world position fixed', () => {
    const store = useEditorStore.getState();
    store.setViewport({ x: 0, y: 0, zoom: 1 });
    store.zoomAt(100, 100, 2);
    const v = useEditorStore.getState().viewport;
    // world point (100,100) at zoom 1 maps to screen (100,100).
    // After zoom 2 it should still map to (100,100): x + 100*2 = 100.
    expect(v.zoom).toBeCloseTo(2, 5);
    expect(v.x + 100 * v.zoom).toBeCloseTo(100, 5);
    expect(v.y + 100 * v.zoom).toBeCloseTo(100, 5);
  });

  it('addConnector with invalid ids returns undefined', () => {
    const store = useEditorStore.getState();
    expect(store.addConnector('missing-a', 'missing-b')).toBeUndefined();
  });

  it('setTool other than select clears selection', () => {
    const store = useEditorStore.getState();
    const id = store.addShape(defaultShapeFor('rect', { x: 0, y: 0 }));
    useEditorStore.getState().select([id]);
    useEditorStore.getState().setTool('rect');
    expect(useEditorStore.getState().selectedIds).toEqual([]);
  });
});
