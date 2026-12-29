# auditkit-mcp

> MCP server that lets coding agents audit web projects: HTTP security headers and cookies, design tokens and contrast pairs, and translation catalogs over stdio.

`auditkit-mcp` is a stdio Model Context Protocol server that wraps three Logismiko Labs libraries so a coding agent can run the audit itself and fix what it finds:

| Tool | Wraps | What it does |
| --- | --- | --- |
| `check_headers` | `@logismikolabs/headerscheck` | Fetches a URL and reports missing or weak security headers and cookie flags |
| `check_tokens` | `@logismikolabs/tokencheck` | Validates design tokens, aliases, CSS custom property drift, and WCAG contrast pairs |
| `check_locales` | `@logismikolabs/localecheck` | Compares translation catalogs for missing keys, placeholders, and untranslated strings |

## Connect an agent

```json
{
  "mcpServers": {
    "auditkit": {
      "command": "npx",
      "args": ["-y", "@logismikolabs/auditkit-mcp"]
    }
  }
}
```

Or point an agent at a local build: `node /absolute/path/to/auditkit-mcp/dist/cli.js`.

## Tool inputs

- `check_headers`: `{ "url": "https://example.com/" }`
- `check_tokens`: `{ "tokensJson": "{...}", "pairsJson": "[{\"fg\":\"color.text\",\"bg\":\"color.bg\"}]", "css": "..." }` (`pairsJson` and `css` optional)
- `check_locales`: `{ "baseLocale": "en", "baseJson": "{...}", "targets": [{ "locale": "fr", "json": "{...}" }] }`

Each tool returns a compact text report in the MCP tool result; a thrown error comes back as `isError: true` with the message.

## Installation

```bash
npm install -g @logismikolabs/auditkit-mcp
```

Or run it without installing it first:

```bash
npx -y @logismikolabs/auditkit-mcp
```

Or run directly from source:

```bash
git clone https://github.com/logismikolabs/auditkit-mcp.git
cd auditkit-mcp
npm install
npm run build
node dist/cli.js
```

## Library

```ts
import { McpServer, createTools } from '@logismikolabs/auditkit-mcp';

const server = new McpServer({ name: 'auditkit-mcp', version: '0.1.0', tools: createTools() });
const response = await server.handleLine(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
```

Exports: `McpServer`, `startStdioServer`, `createTools`, and the `JsonRpcResponse`, `McpServerOptions`, `ToolDefinition`, `ToolResult`, and `ToolOptions` types.

## Limits, stated plainly

- **One request at a time.** Stdio messages are handled in order.
- **Header checks fetch one URL.** Redirects are followed; intermediate hops are not audited.
- **Token and locale tools take inline JSON strings.** They do not read files; pass the contents yourself.
- **No browser-based checks.** Accessibility and visual audits stay in `a11ycheck` and `visualqa-mcp`.

## Ecosystem

- [Logismiko Labs](https://github.com/logismikolabs): the other open-source tools and standards from this studio.
- Need help fixing what the audit finds? See [Logismiko Labs services](https://logismikolabs.com/#services).

## Development

```bash
npm run typecheck
npm run typecheck:tests
npm run build
npm test
```

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for release history.

## License

MIT © [logismikolabs](https://github.com/logismikolabs)
