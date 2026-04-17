import { useEditorStore } from './store';

export type ShortcutAction = 'open-command-palette';

/**
 * Attach global keyboard shortcuts. Returns a cleanup function.
 * Shortcuts:
 *   V         — select tool
 *   R         — rectangle tool
 *   O         — ellipse tool
 *   T         — text tool
 *   A         — arrow/connector tool
 *   Del/Back  — delete selected
 *   Ctrl/⌘+Z  — undo
 *   Ctrl/⌘+Y  — redo (or ⇧+Ctrl/⌘+Z)
 *   Ctrl/⌘+K  — open command palette
 *   Esc       — clear selection
 */
export function registerKeyboardShortcuts(onAction: (a: ShortcutAction) => void): () => void {
  const handler = (e: KeyboardEvent) => {
    // Ignore when typing in inputs / editable elements.
    const target = e.target as HTMLElement | null;
    if (target && isEditable(target)) return;

    const mod = e.metaKey || e.ctrlKey;

    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      onAction('open-command-palette');
      return;
    }
    if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      useEditorStore.getState().undo();
      return;
    }
    if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      useEditorStore.getState().redo();
      return;
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      const st = useEditorStore.getState();
      if (st.selectedIds.length > 0) {
        e.preventDefault();
        st.deleteSelected();
      }
      return;
    }

    if (e.key === 'Escape') {
      useEditorStore.getState().clearSelection();
      return;
    }

    const k = e.key.toLowerCase();
    const setTool = useEditorStore.getState().setTool;
    if (k === 'v') setTool('select');
    else if (k === 'r') setTool('rect');
    else if (k === 'o') setTool('ellipse');
    else if (k === 't') setTool('text');
    else if (k === 'a') setTool('arrow');
  };

  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}

function isEditable(el: HTMLElement): boolean {
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return false;
}
