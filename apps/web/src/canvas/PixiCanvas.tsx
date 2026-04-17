import { useEffect, useRef } from 'react';
import { Application } from 'pixi.js';
import { SceneRenderer } from './SceneRenderer';
import { attachCanvasInteractions } from './interactions';

/**
 * Thin React wrapper around the PixiJS v8 Application. Mounts a <canvas>,
 * initializes the renderer, and wires pointer/keyboard interactions against
 * the Zustand editor store. All heavy lifting (drawing, hit testing) lives in
 * SceneRenderer + interactions so this component stays small.
 */
export function PixiCanvas() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let dispose: (() => void) | undefined;

    const app = new Application();

    app
      .init({
        background: 0xfafafa,
        antialias: true,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
        resizeTo: host,
        preference: 'webgl',
      })
      .then(() => {
        if (disposed) {
          app.destroy(true, { children: true });
          return;
        }
        host.appendChild(app.canvas);
        app.canvas.style.display = 'block';
        app.canvas.style.width = '100%';
        app.canvas.style.height = '100%';
        app.canvas.setAttribute('data-testid', 'pixi-canvas');

        const renderer = new SceneRenderer(app);
        const detachInteractions = attachCanvasInteractions(app, renderer);
        dispose = () => {
          detachInteractions();
          renderer.dispose();
          app.destroy(true, { children: true });
        };
      })
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.error('[PixiCanvas] failed to init', err);
      });

    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      data-testid="canvas-host"
      className="absolute inset-0 touch-none select-none"
      aria-label="Diagram canvas"
      role="application"
    />
  );
}
