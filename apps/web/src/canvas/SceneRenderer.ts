import type { Connector, Scene, Shape } from '@eraser/shared';
import { Application, Container, Graphics, Text, TextStyle } from 'pixi.js';
import { useEditorStore, type Viewport } from '../state/store';

/**
 * Owns the PixiJS display tree for the canvas. Re-reads Zustand state on every
 * frame and re-draws dirty regions. For the MVP we just re-draw everything
 * when the scene or viewport changes — virtualization will come later.
 */
export class SceneRenderer {
  readonly app: Application;
  readonly world: Container;
  readonly grid: Graphics;
  readonly shapesLayer: Container;
  readonly connectorsLayer: Container;
  readonly overlay: Container;
  readonly selection: Graphics;
  readonly pendingShape: Graphics;
  readonly pendingConnector: Graphics;

  private unsubscribe: () => void;
  private lastScene?: Scene;
  private lastViewport?: Viewport;
  private lastSelection: string[] = [];
  private pendingShapePreview: {
    kind: 'rect' | 'ellipse' | 'text';
    x: number;
    y: number;
    w: number;
    h: number;
  } | null = null;
  private pendingConnectorPreview: { x1: number; y1: number; x2: number; y2: number } | null = null;
  private hoveredShapeId: string | null = null;
  private shapeBounds = new Map<string, { x: number; y: number; w: number; h: number }>();

  constructor(app: Application) {
    this.app = app;

    // World root — holds pannable/zoomable content.
    this.world = new Container();
    this.world.label = 'world';
    app.stage.addChild(this.world);

    this.grid = new Graphics();
    this.grid.label = 'grid';
    // Grid is drawn in screen space so it stays crisp at any zoom.
    app.stage.addChildAt(this.grid, 0);

    this.connectorsLayer = new Container();
    this.connectorsLayer.label = 'connectors';
    this.world.addChild(this.connectorsLayer);

    this.shapesLayer = new Container();
    this.shapesLayer.label = 'shapes';
    this.world.addChild(this.shapesLayer);

    this.overlay = new Container();
    this.overlay.label = 'overlay';
    app.stage.addChild(this.overlay);

    this.selection = new Graphics();
    this.overlay.addChild(this.selection);

    this.pendingShape = new Graphics();
    this.overlay.addChild(this.pendingShape);

    this.pendingConnector = new Graphics();
    this.overlay.addChild(this.pendingConnector);

    // Render loop: re-draw on every tick if state changed.
    const tick = () => this.drawIfDirty();
    app.ticker.add(tick);

    // Also re-render on window resize (Application handles canvas size via
    // resizeTo, we just need to redraw the grid / overlays).
    const resizeHandler = () => {
      this.lastViewport = undefined;
    };
    window.addEventListener('resize', resizeHandler);

    this.unsubscribe = () => {
      app.ticker.remove(tick);
      window.removeEventListener('resize', resizeHandler);
    };
  }

  dispose() {
    this.unsubscribe();
  }

  setPendingShapePreview(p: typeof this.pendingShapePreview) {
    this.pendingShapePreview = p;
    // Force overlay redraw on next tick.
    this.lastViewport = undefined;
  }

  setPendingConnectorPreview(p: typeof this.pendingConnectorPreview) {
    this.pendingConnectorPreview = p;
    this.lastViewport = undefined;
  }

  setHoveredShape(id: string | null) {
    if (this.hoveredShapeId !== id) {
      this.hoveredShapeId = id;
      this.lastViewport = undefined;
    }
  }

  /** World coords of the shape under the given world point, or null. */
  hitTestShape(worldX: number, worldY: number): string | null {
    // Iterate top-to-bottom in draw order.
    const state = useEditorStore.getState();
    const order = state.scene.order;
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i];
      if (!id) continue;
      const b = this.shapeBounds.get(id);
      if (!b) continue;
      if (worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
        return id;
      }
    }
    return null;
  }

  screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.app.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const v = useEditorStore.getState().viewport;
    return {
      x: (sx - v.x) / v.zoom,
      y: (sy - v.y) / v.zoom,
    };
  }

  private drawIfDirty() {
    const state = useEditorStore.getState();
    const sceneChanged = state.scene !== this.lastScene;
    const viewportChanged = state.viewport !== this.lastViewport;
    const selectionChanged = state.selectedIds !== this.lastSelection;
    if (!sceneChanged && !viewportChanged && !selectionChanged) return;

    const v = state.viewport;
    this.world.position.set(v.x, v.y);
    this.world.scale.set(v.zoom);

    if (sceneChanged || viewportChanged) {
      this.drawGrid(v);
      this.drawScene(state.scene);
    }

    this.drawSelection(state.scene, state.selectedIds);
    this.drawPendingOverlays(v);

    this.lastScene = state.scene;
    this.lastViewport = v;
    this.lastSelection = state.selectedIds;
  }

  private drawGrid(v: Viewport) {
    const g = this.grid;
    g.clear();
    const { width, height } = this.app.screen;
    const spacing = 40 * v.zoom;
    if (spacing < 8) return; // too dense, skip
    const offsetX = ((v.x % spacing) + spacing) % spacing;
    const offsetY = ((v.y % spacing) + spacing) % spacing;
    for (let x = offsetX; x < width; x += spacing) {
      g.moveTo(x, 0).lineTo(x, height);
    }
    for (let y = offsetY; y < height; y += spacing) {
      g.moveTo(0, y).lineTo(width, y);
    }
    g.stroke({ color: 0xe5e7eb, width: 1, alpha: 1 });
  }

  private drawScene(scene: Scene) {
    // Shapes
    this.shapesLayer.removeChildren();
    this.shapeBounds.clear();
    for (const id of scene.order) {
      const shape = scene.shapes[id];
      if (!shape) continue;
      this.shapesLayer.addChild(renderShape(shape, this.hoveredShapeId === id));
      this.shapeBounds.set(id, {
        x: shape.position.x,
        y: shape.position.y,
        w: shape.size.width,
        h: shape.size.height,
      });
    }

    // Connectors (drawn after so labels land on top of shape edges, but under
    // overlay). We keep them in a sibling layer under shapes for simplicity.
    this.connectorsLayer.removeChildren();
    for (const connector of Object.values(scene.connectors)) {
      this.connectorsLayer.addChild(renderConnector(connector, scene));
    }
  }

  private drawSelection(scene: Scene, ids: string[]) {
    const g = this.selection;
    g.clear();
    if (ids.length === 0) return;
    const v = useEditorStore.getState().viewport;
    for (const id of ids) {
      const s = scene.shapes[id];
      if (!s) continue;
      const x = s.position.x * v.zoom + v.x;
      const y = s.position.y * v.zoom + v.y;
      const w = s.size.width * v.zoom;
      const h = s.size.height * v.zoom;
      g.rect(x - 3, y - 3, w + 6, h + 6).stroke({ color: 0x6366f1, width: 1.5, alpha: 1 });
    }
  }

  private drawPendingOverlays(v: Viewport) {
    const g = this.pendingShape;
    g.clear();
    if (this.pendingShapePreview) {
      const { kind, x, y, w, h } = this.pendingShapePreview;
      const sx = x * v.zoom + v.x;
      const sy = y * v.zoom + v.y;
      const sw = w * v.zoom;
      const sh = h * v.zoom;
      if (kind === 'ellipse') {
        g.ellipse(sx + sw / 2, sy + sh / 2, Math.abs(sw) / 2, Math.abs(sh) / 2);
      } else {
        g.rect(sx, sy, sw, sh);
      }
      g.stroke({ color: 0x6366f1, width: 1.5, alpha: 0.9 });
      g.fill({ color: 0x6366f1, alpha: 0.08 });
    }

    const c = this.pendingConnector;
    c.clear();
    if (this.pendingConnectorPreview) {
      const { x1, y1, x2, y2 } = this.pendingConnectorPreview;
      const sx1 = x1 * v.zoom + v.x;
      const sy1 = y1 * v.zoom + v.y;
      const sx2 = x2 * v.zoom + v.x;
      const sy2 = y2 * v.zoom + v.y;
      c.moveTo(sx1, sy1).lineTo(sx2, sy2);
      c.stroke({ color: 0x6366f1, width: 1.5, alpha: 0.9 });
    }
  }
}

function renderShape(shape: Shape, hovered: boolean): Container {
  const root = new Container();
  root.position.set(shape.position.x, shape.position.y);

  const g = new Graphics();
  const { width: w, height: h } = shape.size;
  const fill = cssColor(shape.style.fill);
  const stroke = cssColor(shape.style.stroke);
  const strokeWidth = hovered ? shape.style.strokeWidth + 1 : shape.style.strokeWidth;

  switch (shape.kind) {
    case 'rect':
      g.roundRect(0, 0, w, h, 6).fill(fill).stroke({ color: stroke, width: strokeWidth });
      break;
    case 'ellipse':
      g.ellipse(w / 2, h / 2, w / 2, h / 2)
        .fill(fill)
        .stroke({ color: stroke, width: strokeWidth });
      break;
    case 'text':
      // Text shapes have an invisible bounding rect so they're still selectable.
      g.rect(0, 0, w, h).fill({ color: 0xffffff, alpha: 0.0001 });
      break;
  }
  root.addChild(g);

  if (shape.label || shape.kind === 'text') {
    const textStyle = new TextStyle({
      fill: shape.style.textColor,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: shape.style.fontSize,
      wordWrap: true,
      wordWrapWidth: Math.max(20, w - 16),
      align: 'center',
    });
    const label = new Text({
      text: shape.label ?? '',
      style: textStyle,
    });
    label.anchor.set(0.5, 0.5);
    label.position.set(w / 2, h / 2);
    root.addChild(label);
  }

  return root;
}

function renderConnector(connector: Connector, scene: Scene): Container {
  const root = new Container();
  const g = new Graphics();

  const from = endpointPoint(connector.from, scene);
  const to = endpointPoint(connector.to, scene);

  // Simple orthogonal-ish routing: go horizontal then vertical with a small
  // elbow, then draw an arrowhead at the end.
  const midX = (from.x + to.x) / 2;
  g.moveTo(from.x, from.y).lineTo(midX, from.y).lineTo(midX, to.y).lineTo(to.x, to.y);
  g.stroke({ color: cssColor(connector.stroke), width: connector.strokeWidth });

  // Arrowhead at destination.
  const dx = to.x - midX;
  const dy = to.y - to.y; // last segment is horizontal from (midX, to.y) -> (to.x, to.y)
  const angle = Math.atan2(dy === 0 ? 0 : dy, dx === 0 ? 1 : dx) || 0;
  const headSize = 8;
  const ax1 = to.x - Math.cos(angle) * headSize + Math.sin(angle) * (headSize / 2);
  const ay1 = to.y - Math.sin(angle) * headSize - Math.cos(angle) * (headSize / 2);
  const ax2 = to.x - Math.cos(angle) * headSize - Math.sin(angle) * (headSize / 2);
  const ay2 = to.y - Math.sin(angle) * headSize + Math.cos(angle) * (headSize / 2);
  g.moveTo(to.x, to.y)
    .lineTo(ax1, ay1)
    .lineTo(ax2, ay2)
    .lineTo(to.x, to.y)
    .fill(cssColor(connector.stroke))
    .stroke({ color: cssColor(connector.stroke), width: connector.strokeWidth });

  root.addChild(g);

  if (connector.label) {
    const mid = { x: midX, y: (from.y + to.y) / 2 };
    const style = new TextStyle({
      fill: '#0f172a',
      fontFamily: 'Inter, system-ui, sans-serif',
      fontSize: 12,
    });
    const t = new Text({ text: connector.label, style });
    t.anchor.set(0.5, 0.5);
    t.position.set(mid.x, mid.y);
    root.addChild(t);
  }

  return root;
}

function endpointPoint(ep: Connector['from'], scene: Scene) {
  if (ep.shapeId) {
    const s = scene.shapes[ep.shapeId];
    if (s) {
      return {
        x: s.position.x + s.size.width / 2,
        y: s.position.y + s.size.height / 2,
      };
    }
  }
  return ep.point;
}

/** Parse a CSS color like "#abcdef" or "rgb(...)" into a 0xRRGGBB number. */
function cssColor(css: string): number {
  if (css.startsWith('#')) {
    const hex = css.slice(1);
    if (hex.length === 3) {
      const r = hex[0];
      const g = hex[1];
      const b = hex[2];
      return parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
    }
    return parseInt(hex.slice(0, 6), 16);
  }
  // Fallback: let Pixi handle named colors via its color parser by returning 0.
  return 0x000000;
}
