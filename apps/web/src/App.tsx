import { useEffect, useState } from 'react';
import { PixiCanvas } from './canvas/PixiCanvas';
import { CommandPalette } from './ui/CommandPalette';
import { StatusBar } from './ui/StatusBar';
import { Toolbar } from './ui/Toolbar';
import { useEditorStore } from './state/store';
import { registerKeyboardShortcuts } from './state/shortcuts';

export function App() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const unregister = registerKeyboardShortcuts((action) => {
      if (action === 'open-command-palette') setPaletteOpen(true);
    });
    return unregister;
  }, []);

  // Subscribe once so the header re-renders when selection changes.
  const tool = useEditorStore((s) => s.tool);
  const selectedCount = useEditorStore((s) => s.selectedIds.length);
  const shapeCount = useEditorStore((s) => s.scene.order.length);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-canvas-bg">
      <header className="z-10 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2 shadow-sm backdrop-blur">
        <div className="flex items-center gap-3">
          <LogoMark />
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-slate-900">Eraser 2.0</span>
            <span className="text-xs text-slate-500">Core canvas MVP</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
          aria-label="Open command palette"
        >
          <span>Command</span>
          <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500 shadow-sm">
            ⌘K
          </kbd>
        </button>
      </header>

      <div className="relative flex-1">
        <Toolbar />
        <PixiCanvas />
      </div>

      <StatusBar tool={tool} selectedCount={selectedCount} shapeCount={shapeCount} />

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

function LogoMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#0f172a" />
      <path
        d="M8 20 L14 10 L20 18 L24 14"
        stroke="#6366f1"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="14" r="2" fill="#6366f1" />
    </svg>
  );
}
