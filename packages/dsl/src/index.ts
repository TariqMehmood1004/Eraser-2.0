/**
 * Diagram-as-Code DSL — v0 placeholder.
 *
 * Long-term plan: own a small AST that compiles to both Mermaid and our internal
 * Scene ops so we can escape Mermaid's layout limits and drive live bidirectional
 * sync between code view and canvas.
 *
 * This module currently ships a deliberately minimal line-based parser so that
 * downstream code can start depending on the module shape. Future work will
 * replace it with a proper tokenizer/parser.
 *
 * Supported grammar (v0):
 *   shape <id> <kind> <label?>    // kind: rect | ellipse | text
 *   edge  <fromId> -> <toId> <label?>
 *   # comment
 */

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

export interface ParseIssue {
  line: number;
  message: string;
}

export interface ParseResult {
  scene: Scene;
  issues: ParseIssue[];
}

const SHAPE_KINDS: ReadonlySet<ShapeKind> = new Set<ShapeKind>(['rect', 'ellipse', 'text']);

/** Default grid spacing (px) used when auto-laying-out shapes from DSL. */
const LAYOUT_COL_WIDTH = 220;
const LAYOUT_ROW_HEIGHT = 140;
const SHAPE_WIDTH = 160;
const SHAPE_HEIGHT = 80;

export function parse(source: string): ParseResult {
  const scene = emptyScene();
  const issues: ParseIssue[] = [];
  const shapeByDslId = new Map<string, Shape>();
  let cursor = 0;

  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const parts = line.split(/\s+/);
    const keyword = parts[0];

    if (keyword === 'shape') {
      const dslId = parts[1];
      const kindToken = parts[2];
      if (!dslId || !kindToken) {
        issues.push({ line: i + 1, message: 'shape requires <id> <kind>' });
        continue;
      }
      if (!SHAPE_KINDS.has(kindToken as ShapeKind)) {
        issues.push({
          line: i + 1,
          message: `unknown shape kind "${kindToken}" (expected rect|ellipse|text)`,
        });
        continue;
      }
      const label = parts.slice(3).join(' ') || undefined;
      const now = Date.now();
      const col = cursor % 4;
      const row = Math.floor(cursor / 4);
      cursor += 1;

      const shape: Shape = {
        id: makeId('shape'),
        kind: kindToken as ShapeKind,
        position: { x: col * LAYOUT_COL_WIDTH, y: row * LAYOUT_ROW_HEIGHT },
        size: { width: SHAPE_WIDTH, height: SHAPE_HEIGHT },
        label,
        style: { ...DEFAULT_SHAPE_STYLE },
        createdAt: now,
        updatedAt: now,
      };
      scene.shapes[shape.id] = shape;
      scene.order.push(shape.id);
      shapeByDslId.set(dslId, shape);
      continue;
    }

    if (keyword === 'edge') {
      const fromId = parts[1];
      const arrow = parts[2];
      const toId = parts[3];
      if (!fromId || arrow !== '->' || !toId) {
        issues.push({ line: i + 1, message: 'edge syntax: edge <fromId> -> <toId> [label]' });
        continue;
      }
      const from = shapeByDslId.get(fromId);
      const to = shapeByDslId.get(toId);
      if (!from || !to) {
        issues.push({
          line: i + 1,
          message:
            `edge references unknown shape(s): ${!from ? fromId : ''} ${!to ? toId : ''}`.trim(),
        });
        continue;
      }
      const label = parts.slice(4).join(' ') || undefined;
      const now = Date.now();
      const connector: Connector = {
        id: makeId('edge'),
        from: { shapeId: from.id, point: centerOf(from) },
        to: { shapeId: to.id, point: centerOf(to) },
        stroke: DEFAULT_CONNECTOR_STROKE,
        strokeWidth: DEFAULT_CONNECTOR_STROKE_WIDTH,
        label,
        createdAt: now,
        updatedAt: now,
      };
      scene.connectors[connector.id] = connector;
      continue;
    }

    issues.push({ line: i + 1, message: `unknown directive "${keyword}"` });
  }

  return { scene, issues };
}

function centerOf(s: Shape) {
  return {
    x: s.position.x + s.size.width / 2,
    y: s.position.y + s.size.height / 2,
  };
}
