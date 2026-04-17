import { Command } from 'cmdk';
import { useEffect, useMemo } from 'react';
import { parse as parseDsl } from '@eraser/dsl';
import { defaultShapeFor, useEditorStore, type Tool } from '../state/store';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Action {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

export function CommandPalette({ open, onOpenChange }: Props) {
  const setTool = useEditorStore((s) => s.setTool);
  const resetView = useEditorStore((s) => s.resetView);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const clearCanvas = useEditorStore((s) => s.clearCanvas);
  const loadScene = useEditorStore((s) => s.loadScene);
  const addShape = useEditorStore((s) => s.addShape);
  const addConnector = useEditorStore((s) => s.addConnector);

  const actions: Action[] = useMemo(() => {
    const toolAction = (id: Tool, label: string): Action => ({
      id: `tool-${id}`,
      label: `Switch to ${label} tool`,
      hint: shortcutFor(id),
      run: () => setTool(id),
    });

    const dismiss = (fn: () => void) => () => {
      fn();
      onOpenChange(false);
    };

    return [
      toolAction('select', 'Select'),
      toolAction('rect', 'Rectangle'),
      toolAction('ellipse', 'Ellipse'),
      toolAction('text', 'Text'),
      toolAction('arrow', 'Arrow'),
      { id: 'undo', label: 'Undo', hint: '⌘Z', run: undo },
      { id: 'redo', label: 'Redo', hint: '⌘⇧Z', run: redo },
      { id: 'reset-view', label: 'Reset view', run: resetView },
      { id: 'clear', label: 'Clear canvas', run: clearCanvas },
      {
        id: 'insert-flow',
        label: 'Insert sample 3-tier diagram',
        run: dismiss(() => {
          const { scene } = parseDsl(`
            shape web rect Web Client
            shape api rect API
            shape db ellipse Postgres
            edge web -> api request
            edge api -> db query
          `);
          loadScene(scene);
        }),
      },
      {
        id: 'insert-rect',
        label: 'Insert rectangle at origin',
        run: dismiss(() => {
          const id = addShape(defaultShapeFor('rect', { x: 40, y: 40 }));
          useEditorStore.getState().select([id]);
        }),
      },
      {
        id: 'connect-last-two',
        label: 'Connect last two shapes',
        run: dismiss(() => {
          const order = useEditorStore.getState().scene.order;
          if (order.length < 2) return;
          const a = order[order.length - 2];
          const b = order[order.length - 1];
          if (a && b) addConnector(a, b);
        }),
      },
    ];
  }, [
    setTool,
    resetView,
    undo,
    redo,
    clearCanvas,
    loadScene,
    addShape,
    addConnector,
    onOpenChange,
  ]);

  // Close on Escape at the container level (cmdk handles it internally, but we
  // also bind it so Esc dismisses the palette reliably across browsers).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/30 pt-32 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="w-[min(540px,90vw)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <Command label="Command palette">
          <Command.Input placeholder="Type a command…" autoFocus />
          <div className="h-px w-full bg-slate-100" />
          <Command.List>
            <Command.Empty>No results.</Command.Empty>
            <Command.Group heading="Actions">
              {actions.map((a) => (
                <Command.Item key={a.id} value={a.label} onSelect={() => a.run()}>
                  <span className="flex-1">{a.label}</span>
                  {a.hint ? (
                    <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      {a.hint}
                    </kbd>
                  ) : null}
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}

function shortcutFor(tool: Tool): string {
  switch (tool) {
    case 'select':
      return 'V';
    case 'rect':
      return 'R';
    case 'ellipse':
      return 'O';
    case 'text':
      return 'T';
    case 'arrow':
      return 'A';
  }
}
