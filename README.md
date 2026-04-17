# Eraser 2.0

An AI-native, real-time collaborative canvas for system design, documentation, and technical
ideation — combining the best of eraser.io, Excalidraw, Figma, and Miro with deeper code-awareness.

> **Status:** Early MVP. This repo currently contains the monorepo scaffold and a core WebGL canvas
> (infinite pan/zoom, shapes, connectors, selection, undo/redo, Command-K). Multiplayer (Yjs), the
> docs mode, AI agents, and integrations are planned follow-ups.

## Core differentiator

> **Diagram as Code + AI as Teammate** — everything is versioned, multiplayer, and AI can
> read/write/modify both diagrams and linked docs/code.

## Monorepo layout

```
Eraser-2.0/
├─ apps/
│  ├─ web/          # React + TS + Vite + PixiJS canvas
│  └─ server/       # Fastify stub (health only for now)
├─ packages/
│  ├─ shared/       # Shared TS types (Shape, Connector, Scene, Point)
│  └─ dsl/          # Diagram-as-code DSL (placeholder parser)
└─ .github/workflows/ci.yml
```

## Requirements

- Node.js >= 20
- pnpm 9

## Getting started

```bash
pnpm install
pnpm dev
```

Then open http://localhost:5173 for the web app. The Fastify stub runs at http://localhost:4000.

## Scripts

| Command           | What it does                       |
| ----------------- | ---------------------------------- |
| `pnpm dev`        | Run web + server in parallel       |
| `pnpm dev:web`    | Run only the web app               |
| `pnpm dev:server` | Run only the Fastify server        |
| `pnpm build`      | Build every workspace package      |
| `pnpm lint`       | ESLint across all packages         |
| `pnpm typecheck`  | TypeScript project-wide type check |
| `pnpm test`       | Vitest across all packages         |
| `pnpm format`     | Prettier format all files          |

## MVP capabilities

- Infinite WebGL canvas via PixiJS (pan + zoom, grid background)
- Rectangle, ellipse, and text shapes
- Connector/arrow tool between shapes with basic orthogonal routing
- Selection, move, resize, and delete
- Undo / redo history (Zustand + immer)
- Toolbar and Command-K palette (cmdk)
- Keyboard shortcuts (V select, R rect, O ellipse, T text, A arrow, Del delete, ⌘/Ctrl+Z/Y undo/redo)

## Roadmap

See the [original product spec](./docs/PRODUCT_SPEC.md) for the full vision. Near-term focus:

1. **Multiplayer** via Yjs + Hocuspocus
2. **Docs mode** (Notion-style) with embedded canvases
3. **AI agents** (prompt → diagram, code → diagram)
4. **DSL ↔ visual** two-way sync (Mermaid, PlantUML, C4)
5. **Integrations** (GitHub, Linear, AWS import)

## License

TBD
