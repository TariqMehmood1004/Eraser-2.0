import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from './Toolbar';
import { useEditorStore } from '../state/store';

describe('Toolbar', () => {
  beforeEach(() => {
    useEditorStore.setState({
      scene: { shapes: {}, connectors: {}, order: [] },
      selectedIds: [],
      tool: 'select',
      viewport: { x: 0, y: 0, zoom: 1 },
      past: [],
      future: [],
    });
  });

  it('renders each tool button', () => {
    render(<Toolbar />);
    expect(screen.getByTestId('tool-select')).toBeInTheDocument();
    expect(screen.getByTestId('tool-rect')).toBeInTheDocument();
    expect(screen.getByTestId('tool-ellipse')).toBeInTheDocument();
    expect(screen.getByTestId('tool-text')).toBeInTheDocument();
    expect(screen.getByTestId('tool-arrow')).toBeInTheDocument();
  });

  it('switches tool on click', () => {
    render(<Toolbar />);
    fireEvent.click(screen.getByTestId('tool-rect'));
    expect(useEditorStore.getState().tool).toBe('rect');
  });

  it('marks active tool with aria-pressed', () => {
    render(<Toolbar />);
    fireEvent.click(screen.getByTestId('tool-ellipse'));
    expect(screen.getByTestId('tool-ellipse')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('tool-select')).toHaveAttribute('aria-pressed', 'false');
  });
});
