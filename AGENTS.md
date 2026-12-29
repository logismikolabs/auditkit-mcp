# Agent Guidelines

- Never use em dashes (`U+2014`) in prose, documentation, comments, alt text, or commit messages. Use commas, colons, parentheses, or separate sentences instead.
- Run `npm run typecheck`, `npm run typecheck:tests`, `npm run build`, and `npm test` after code changes.
- Keep the protocol implementation in `src/server.ts` dependency free, and wrap the sibling Logismiko Labs libraries rather than reimplementing their checks.
