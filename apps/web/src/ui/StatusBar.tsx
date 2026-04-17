import type { Tool } from '../state/store';

interface Props {
  tool: Tool;
  selectedCount: number;
  shapeCount: number;
}

const TOOL_LABEL: Record<Tool, string> = {
  select: 'Select',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  text: 'Text',
  arrow: 'Arrow',
};

export function StatusBar({ tool, selectedCount, shapeCount }: Props) {
  return (
    <footer className="z-10 flex items-center justify-between border-t border-slate-200 bg-white/90 px-4 py-1.5 text-xs text-slate-500 backdrop-blur">
      <div className="flex items-center gap-4">
        <span>
          Tool: <span className="font-medium text-slate-700">{TOOL_LABEL[tool]}</span>
        </span>
        <span>
          Selected: <span className="font-medium text-slate-700">{selectedCount}</span>
        </span>
        <span>
          Shapes: <span className="font-medium text-slate-700">{shapeCount}</span>
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span>Scroll to zoom · Shift-drag or middle-drag to pan</span>
      </div>
    </footer>
  );
}
