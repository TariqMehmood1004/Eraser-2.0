/**
 * Shared scene types used by the canvas renderer, DSL, and (future) collab server.
 * These types are intentionally plain data — no class instances — so they can
 * survive JSON serialization and round-trip through Yjs/Automerge in the future.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export type ShapeKind = 'rect' | 'ellipse' | 'text';

export interface ShapeStyle {
  /** Fill color, any valid CSS color. */
  fill: string;
  /** Stroke color. */
  stroke: string;
  /** Stroke width in px. */
  strokeWidth: number;
  /** Text color (used for text shapes and labels). */
  textColor: string;
  /** Font size for text shapes/labels. */
  fontSize: number;
}

export interface Shape {
  id: string;
  kind: ShapeKind;
  /** Top-left corner in world coordinates. */
  position: Point;
  size: Size;
  /** Optional label rendered inside the shape (or the main text for text shapes). */
  label?: string;
  style: ShapeStyle;
  /** Creation / update timestamps (epoch ms) for future version-history support. */
  createdAt: number;
  updatedAt: number;
}

export interface ConnectorEndpoint {
  /** If present, this endpoint is magnetically attached to a shape. */
  shapeId?: string;
  /** Free-floating world coordinate when no shapeId, or fallback if shape is deleted. */
  point: Point;
}

export interface Connector {
  id: string;
  from: ConnectorEndpoint;
  to: ConnectorEndpoint;
  /** Styling kept flat to match Shape. */
  stroke: string;
  strokeWidth: number;
  /** Optional label rendered near the midpoint. */
  label?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Scene {
  shapes: Record<string, Shape>;
  connectors: Record<string, Connector>;
  /** Stable draw order — back-to-front. */
  order: string[];
}

export const DEFAULT_SHAPE_STYLE: ShapeStyle = {
  fill: '#ffffff',
  stroke: '#0f172a',
  strokeWidth: 1.5,
  textColor: '#0f172a',
  fontSize: 14,
};

export const DEFAULT_CONNECTOR_STROKE = '#0f172a';
export const DEFAULT_CONNECTOR_STROKE_WIDTH = 1.5;

export function emptyScene(): Scene {
  return { shapes: {}, connectors: {}, order: [] };
}
