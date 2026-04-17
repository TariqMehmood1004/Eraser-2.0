import type { Application } from 'pixi.js';
import { defaultShapeFor, useEditorStore } from '../state/store';
import type { SceneRenderer } from './SceneRenderer';

/**
 * Wire up pointer + wheel events on the Pixi canvas to update the editor
 * store. Returns a cleanup function. This intentionally lives outside of any
 * React render path so it doesn't re-attach on re-renders.
 */
export function attachCanvasInteractions(app: Application, renderer: SceneRenderer): () => void {
  const canvas = app.canvas;

  type DragKind = 'none' | 'pan' | 'create' | 'move' | 'connect';
  let drag: DragKind = 'none';
  let startScreen = { x: 0, y: 0 };
  let startWorld = { x: 0, y: 0 };
  let startViewport = { x: 0, y: 0, zoom: 1 };
  let createdIdsForMove: string[] = [];
  let connectFromId: string | null = null;
  let pendingCreate: 'rect' | 'ellipse' | 'text' | null = null;

  const onPointerDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    startScreen = { x: e.clientX, y: e.clientY };
    const world = renderer.screenToWorld(e.clientX, e.clientY);
    startWorld = world;
    const state = useEditorStore.getState();
    startViewport = { ...state.viewport };

    // Middle mouse or space pressed -> always pan.
    if (e.button === 1 || e.shiftKey) {
      drag = 'pan';
      return;
    }

    if (state.tool === 'select') {
      const hit = renderer.hitTestShape(world.x, world.y);
      if (hit) {
        // Select (or add to selection with shift) and start move.
        const already = state.selectedIds.includes(hit);
        if (e.metaKey || e.ctrlKey) {
          state.select(
            already ? state.selectedIds.filter((x) => x !== hit) : [...state.selectedIds, hit],
          );
        } else if (!already) {
          state.select([hit]);
        }
        createdIdsForMove = useEditorStore.getState().selectedIds;
        drag = 'move';
      } else {
        state.clearSelection();
        drag = 'pan';
      }
      return;
    }

    if (state.tool === 'arrow') {
      const hit = renderer.hitTestShape(world.x, world.y);
      if (hit) {
        connectFromId = hit;
        drag = 'connect';
        renderer.setPendingConnectorPreview({
          x1: world.x,
          y1: world.y,
          x2: world.x,
          y2: world.y,
        });
      }
      return;
    }

    // Shape creation tools.
    if (state.tool === 'rect' || state.tool === 'ellipse' || state.tool === 'text') {
      pendingCreate = state.tool;
      drag = 'create';
      renderer.setPendingShapePreview({
        kind: state.tool,
        x: world.x,
        y: world.y,
        w: 0,
        h: 0,
      });
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    const world = renderer.screenToWorld(e.clientX, e.clientY);
    const state = useEditorStore.getState();

    // Update hover highlight in select/arrow modes.
    if (drag === 'none' && (state.tool === 'select' || state.tool === 'arrow')) {
      renderer.setHoveredShape(renderer.hitTestShape(world.x, world.y));
    }

    if (drag === 'none') return;

    if (drag === 'pan') {
      const dx = e.clientX - startScreen.x;
      const dy = e.clientY - startScreen.y;
      useEditorStore.getState().setViewport({
        x: startViewport.x + dx,
        y: startViewport.y + dy,
        zoom: startViewport.zoom,
      });
      return;
    }

    if (drag === 'move') {
      const prevWorld = { ...startWorld };
      const ddx = world.x - prevWorld.x;
      const ddy = world.y - prevWorld.y;
      if (createdIdsForMove.length > 0 && (ddx !== 0 || ddy !== 0)) {
        useEditorStore.getState().moveShapes(createdIdsForMove, ddx, ddy);
        startWorld = world;
      }
      return;
    }

    if (drag === 'create' && pendingCreate) {
      const x = Math.min(startWorld.x, world.x);
      const y = Math.min(startWorld.y, world.y);
      const w = Math.abs(world.x - startWorld.x);
      const h = Math.abs(world.y - startWorld.y);
      renderer.setPendingShapePreview({ kind: pendingCreate, x, y, w, h });
      return;
    }

    if (drag === 'connect' && connectFromId) {
      const src = useEditorStore.getState().scene.shapes[connectFromId];
      if (src) {
        renderer.setPendingConnectorPreview({
          x1: src.position.x + src.size.width / 2,
          y1: src.position.y + src.size.height / 2,
          x2: world.x,
          y2: world.y,
        });
        renderer.setHoveredShape(renderer.hitTestShape(world.x, world.y));
      }
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);

    const world = renderer.screenToWorld(e.clientX, e.clientY);

    if (drag === 'create' && pendingCreate) {
      const x = Math.min(startWorld.x, world.x);
      const y = Math.min(startWorld.y, world.y);
      const rawW = Math.abs(world.x - startWorld.x);
      const rawH = Math.abs(world.y - startWorld.y);
      // Click without drag → default-sized shape at cursor.
      const useDefault = rawW < 10 && rawH < 10;
      const size = useDefault ? undefined : { width: rawW, height: rawH };
      const partial = defaultShapeFor(
        pendingCreate,
        { x: useDefault ? x - 80 : x, y: useDefault ? y - 40 : y },
        size,
      );
      const id = useEditorStore.getState().addShape(partial);
      useEditorStore.getState().select([id]);
      useEditorStore.getState().setTool('select');
    }

    if (drag === 'connect' && connectFromId) {
      const target = renderer.hitTestShape(world.x, world.y);
      if (target && target !== connectFromId) {
        useEditorStore.getState().addConnector(connectFromId, target);
      }
    }

    // Clean up ephemeral state.
    drag = 'none';
    pendingCreate = null;
    connectFromId = null;
    createdIdsForMove = [];
    renderer.setPendingShapePreview(null);
    renderer.setPendingConnectorPreview(null);
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const world = renderer.screenToWorld(e.clientX, e.clientY);
    // Trackpad pinch comes through as ctrlKey+wheel; both should zoom.
    const factor = Math.pow(1.0015, -e.deltaY);
    useEditorStore.getState().zoomAt(world.x, world.y, factor);
  };

  const onDblClick = (e: MouseEvent) => {
    const world = renderer.screenToWorld(e.clientX, e.clientY);
    const hit = renderer.hitTestShape(world.x, world.y);
    if (!hit) return;
    const state = useEditorStore.getState();
    const shape = state.scene.shapes[hit];
    const current = shape?.label ?? '';
    // Simple prompt-based labeling for MVP; a real inline editor lands later.
    const next = window.prompt('Edit label', current);
    if (next !== null) {
      state.setLabel(hit, next);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('dblclick', onDblClick);

  return () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('dblclick', onDblClick);
  };
}
