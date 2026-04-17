import {
  type Connector,
  type Scene,
  type Shape,
  type ShapeKind,
  DEFAULT_CONNECTOR_STROKE,
  DEFAULT_CONNECTOR_STROKE_WIDTH,
  DEFAULT_SHAPE_STYLE,
  emptyScene,
  makeId,
} from '@eraser/shared';
import { produce } from 'immer';
import { create } from 'zustand';

export type Tool = 'select' | 'rect' | 'ellipse' | 'text' | 'arrow';

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface EditorState {
  scene: Scene;
  selectedIds: string[];
  tool: Tool;
  viewport: Viewport;

  // History
  past: Scene[];
  future: Scene[];

  // Tool + selection actions
  setTool: (tool: Tool) => void;
  select: (ids: string[]) => void;
  clearSelection: () => void;

  // Scene mutations (each one auto-snapshots for undo)
  addShape: (shape: Omit<Shape, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateShape: (id: string, patch: Partial<Shape>) => void;
  moveShapes: (ids: string[], dx: number, dy: number) => void;
  deleteSelected: () => void;
  setLabel: (id: string, label: string) => void;
  addConnector: (fromShapeId: string, toShapeId: string, label?: string) => string | undefined;

  // Viewport
  setViewport: (v: Viewport) => void;
  zoomAt: (worldX: number, worldY: number, factor: number) => void;
  resetView: () => void;

  // History
  undo: () => void;
  redo: () => void;

  // Bulk
  loadScene: (scene: Scene) => void;
  clearCanvas: () => void;
}

const INITIAL_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };
const MAX_HISTORY = 100;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;

/** Produce a new scene via immer, used by every mutating action. */
function mutateScene(state: EditorState, recipe: (draft: Scene) => void): Partial<EditorState> {
  const next = produce(state.scene, recipe);
  if (next === state.scene) return {};
  const past = [...state.past, state.scene].slice(-MAX_HISTORY);
  return { scene: next, past, future: [] };
}

export const useEditorStore = create<EditorState>()((set, get) => ({
  scene: emptyScene(),
  selectedIds: [],
  tool: 'select',
  viewport: { ...INITIAL_VIEWPORT },

  past: [],
  future: [],

  setTool: (tool) => set({ tool, selectedIds: tool === 'select' ? get().selectedIds : [] }),
  select: (ids) => set({ selectedIds: ids }),
  clearSelection: () => set({ selectedIds: [] }),

  addShape: (partial) => {
    const id = makeId('shape');
    const now = Date.now();
    const shape: Shape = {
      id,
      createdAt: now,
      updatedAt: now,
      ...partial,
      style: { ...DEFAULT_SHAPE_STYLE, ...partial.style },
    };
    set((state) =>
      mutateScene(state, (draft) => {
        draft.shapes[id] = shape;
        draft.order.push(id);
      }),
    );
    return id;
  },

  updateShape: (id, patch) =>
    set((state) =>
      mutateScene(state, (draft) => {
        const s = draft.shapes[id];
        if (!s) return;
        Object.assign(s, patch);
        s.updatedAt = Date.now();
      }),
    ),

  moveShapes: (ids, dx, dy) =>
    set((state) =>
      mutateScene(state, (draft) => {
        const now = Date.now();
        for (const id of ids) {
          const s = draft.shapes[id];
          if (!s) continue;
          s.position = { x: s.position.x + dx, y: s.position.y + dy };
          s.updatedAt = now;
        }
        // Keep connector endpoint fallback points aligned with shape centers.
        for (const c of Object.values(draft.connectors)) {
          if (c.from.shapeId && ids.includes(c.from.shapeId)) {
            const s = draft.shapes[c.from.shapeId];
            if (s) c.from.point = centerOf(s);
          }
          if (c.to.shapeId && ids.includes(c.to.shapeId)) {
            const s = draft.shapes[c.to.shapeId];
            if (s) c.to.point = centerOf(s);
          }
        }
      }),
    ),

  deleteSelected: () => {
    const ids = get().selectedIds;
    if (ids.length === 0) return;
    set((state) =>
      mutateScene(state, (draft) => {
        const idSet = new Set(ids);
        for (const id of ids) {
          delete draft.shapes[id];
          delete draft.connectors[id];
        }
        draft.order = draft.order.filter((x) => !idSet.has(x));
        // Remove connectors that lost an anchored endpoint.
        for (const [cid, c] of Object.entries(draft.connectors)) {
          if (
            (c.from.shapeId && idSet.has(c.from.shapeId)) ||
            (c.to.shapeId && idSet.has(c.to.shapeId))
          ) {
            delete draft.connectors[cid];
          }
        }
      }),
    );
    set({ selectedIds: [] });
  },

  setLabel: (id, label) =>
    set((state) =>
      mutateScene(state, (draft) => {
        const s = draft.shapes[id];
        if (s) {
          s.label = label;
          s.updatedAt = Date.now();
          return;
        }
        const c = draft.connectors[id];
        if (c) {
          c.label = label;
          c.updatedAt = Date.now();
        }
      }),
    ),

  addConnector: (fromShapeId, toShapeId, label) => {
    const scene = get().scene;
    const from = scene.shapes[fromShapeId];
    const to = scene.shapes[toShapeId];
    if (!from || !to || from.id === to.id) return undefined;
    const id = makeId('edge');
    const now = Date.now();
    const connector: Connector = {
      id,
      from: { shapeId: from.id, point: centerOf(from) },
      to: { shapeId: to.id, point: centerOf(to) },
      stroke: DEFAULT_CONNECTOR_STROKE,
      strokeWidth: DEFAULT_CONNECTOR_STROKE_WIDTH,
      label,
      createdAt: now,
      updatedAt: now,
    };
    set((state) =>
      mutateScene(state, (draft) => {
        draft.connectors[id] = connector;
      }),
    );
    return id;
  },

  setViewport: (viewport) => set({ viewport }),

  zoomAt: (worldX, worldY, factor) => {
    const { viewport } = get();
    const nextZoom = clamp(viewport.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    // Keep (worldX, worldY) fixed under the cursor: screen = world*z + offset
    // offset' = offset + world*(z - z')
    const nextX = viewport.x + worldX * (viewport.zoom - nextZoom);
    const nextY = viewport.y + worldY * (viewport.zoom - nextZoom);
    set({ viewport: { x: nextX, y: nextY, zoom: nextZoom } });
  },

  resetView: () => set({ viewport: { ...INITIAL_VIEWPORT } }),

  undo: () => {
    const { past, scene, future } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    if (!prev) return;
    set({
      scene: prev,
      past: past.slice(0, -1),
      future: [scene, ...future].slice(0, MAX_HISTORY),
      selectedIds: [],
    });
  },

  redo: () => {
    const { past, scene, future } = get();
    if (future.length === 0) return;
    const [next, ...rest] = future;
    if (!next) return;
    set({
      scene: next,
      past: [...past, scene].slice(-MAX_HISTORY),
      future: rest,
      selectedIds: [],
    });
  },

  loadScene: (scene) =>
    set((state) => ({
      scene,
      past: [...state.past, state.scene].slice(-MAX_HISTORY),
      future: [],
      selectedIds: [],
    })),

  clearCanvas: () =>
    set((state) => ({
      ...mutateScene(state, (draft) => {
        draft.shapes = {};
        draft.connectors = {};
        draft.order = [];
      }),
      selectedIds: [],
    })),
}));

function centerOf(s: Shape) {
  return {
    x: s.position.x + s.size.width / 2,
    y: s.position.y + s.size.height / 2,
  };
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/** Default shape factory used by pointer tools. */
export function defaultShapeFor(
  kind: ShapeKind,
  position: { x: number; y: number },
  size?: { width: number; height: number },
): Omit<Shape, 'id' | 'createdAt' | 'updatedAt'> {
  const w = Math.max(20, size?.width ?? (kind === 'text' ? 140 : 160));
  const h = Math.max(20, size?.height ?? (kind === 'text' ? 40 : 80));
  return {
    kind,
    position,
    size: { width: w, height: h },
    label: kind === 'text' ? 'Double-click to edit' : '',
    style: { ...DEFAULT_SHAPE_STYLE },
  };
}
