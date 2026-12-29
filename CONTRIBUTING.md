# Contributing to auditkit-mcp

Thank you for your interest in contributing to `auditkit-mcp`!

## Development Setup

1. Ensure Node.js `>= 20.11.0` is installed.
2. Run:

```bash
npm install
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

## Adding a Tool

- **Tools:** add a definition in `src/tools.ts` using the shared schema shape; keep each handler thin and delegate the real check to the sibling `@logismikolabs/*` library.
- **Tests:** add a `tools/call` case in `tests/auditkit.test.ts`; header tests inject a fake `fetch` so they stay offline.
- **Protocol:** keep `src/server.ts` dependency free and limited to initialize, ping, tools/list, and tools/call.
- **Style:** never use em dashes (`U+2014`) in prose, comments, or documentation. Always run `npm run typecheck`, `npm run build`, and `npm test` before opening a PR.
