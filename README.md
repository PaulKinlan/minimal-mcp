# minimal-mcp

Streamable HTTP MCP server (`2025-03-26`) and Skybridge widget inspector running on Cloudflare Workers, migrated from [`paulkinlan/minimal-mcp`](https://www.val.town/x/paulkinlan/minimal-mcp).

- **Staging URL:** https://minimal-mcp.kinlan-test.workers.dev
- **MCP Endpoint:** `https://minimal-mcp.kinlan-test.workers.dev/mcp`
- **Val Town Origin (Redirect Readiness):** `https://paulkinlan--c24c692ea49a11f0b58d0224a6c84d84.web.val.run` *(do not set redirect until staging verification is approved)*

## Features

- **Streamable HTTP MCP (`/mcp`):** Supports `POST` (JSON-RPC 2.0 requests, notifications, batches, optional SSE response), `GET` (`Accept: text/event-stream`), `DELETE` (session termination), and `OPTIONS` (CORS), with `Mcp-Session-Id` & `MCP-Protocol-Version` headers.
- **MCP Tools:**
  - `add`: Adds `a` and `b` and attaches the `ui://widget/add.html` Skybridge widget metadata.
  - `calculate`: Safe recursive-descent arithmetic evaluator (`+`, `-`, `*`, `/`, `%`, `^`, parentheses, `pi`, `e`, `sqrt`, `abs`, `round`, `floor`, `ceil`, `min`, `max` — zero `eval()`).
  - `echo`: Echoes a message with optional uppercase transform and edge metadata.
  - `time`: Returns UTC timestamp, localized time, and `request.cf` edge metadata.
- **MCP Resources & Prompts:**
  - `ui://widget/add.html` (`text/html+skybridge`): Cleaned Skybridge UI widget (stray `debugger;` removed, accessible `light-dark()` UI).
  - `minimal-mcp://server-info` (`application/json`): Server capability & edge summary.
  - Prompts: `calculate-expression`, `edge-diagnostics`.
- **Interactive Browser Playground (`GET /`):** WCAG AA accessible inspector (`light-dark()`, `<main>`, `<label for>`, `:focus-visible`, `aria-live="polite"`) with live `/mcp` handshake/tool tester, sandboxed `<iframe>` Skybridge widget preview, and copy-ready MCP client configs.

## Commands

```bash
npm install
npm run cf-typegen   # Generate worker-configuration.d.ts
npm run typecheck    # TypeScript check
npm test             # Run Vitest suite
npm run build        # Dry-run Wrangler bundle
npm run dev          # Local Wrangler dev server
npm run deploy       # Deploy to Cloudflare Workers
```

## MCP Client Configuration

### Streamable HTTP (`mcp_config.json`)

```json
{
  "mcpServers": {
    "minimal-mcp": {
      "url": "https://minimal-mcp.kinlan-test.workers.dev/mcp"
    }
  }
}
```

### Claude Desktop (`claude_desktop_config.json` via `mcp-remote`)

```json
{
  "mcpServers": {
    "minimal-mcp": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://minimal-mcp.kinlan-test.workers.dev/mcp"
      ]
    }
  }
}
```
