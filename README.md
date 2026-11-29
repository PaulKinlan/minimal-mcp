# minimal-mcp

A minimal, standards-compliant **Model Context Protocol (MCP)** server implementing the **Streamable HTTP transport (`2025-03-26`)**, Skybridge UI widget resources, and an interactive browser playground — running on **Cloudflare Workers** and **Hono**.

**Live:** [https://minimal-mcp.kinlan-test.workers.dev](https://minimal-mcp.kinlan-test.workers.dev)  
**MCP Endpoint:** `https://minimal-mcp.kinlan-test.workers.dev/mcp`

## Features

- **Streamable HTTP MCP Transport (`/mcp`):** Full support for `POST` (JSON-RPC 2.0 requests, notifications, batches, and optional SSE responses), `GET` (`Accept: text/event-stream`), `DELETE` (session termination), and `OPTIONS` (CORS), with `Mcp-Session-Id` and `MCP-Protocol-Version` headers.
- **Four Built-in MCP Tools:**
  - `add` — Adds finite numbers `a` and `b`, returning structured output plus OpenAI/Skybridge widget metadata (`ui://widget/add.html`).
  - `calculate` — Evaluates arithmetic expressions using a safe recursive-descent parser (`+`, `-`, `*`, `/`, `%`, `^`, parentheses, `pi`, `e`, `sqrt`, `abs`, `round`, `floor`, `ceil`, `min`, `max` — zero `eval()`).
  - `echo` — Echoes input text with optional `uppercase` transform plus edge colo and timestamp metadata.
  - `time` — Returns UTC ISO time, localized time for an optional IANA `timezone`, and live Cloudflare `request.cf` edge metadata (colo, country, city, region, protocol, TLS version).
- **MCP Resources & Prompts:**
  - `ui://widget/add.html` (`text/html+skybridge`) — Accessible Skybridge UI widget bound to the `add` tool.
  - `minimal-mcp://server-info` (`application/json`) — Live server metadata, tool catalog, and edge context.
  - Prompts: `calculate-expression` and `edge-diagnostics`.
- **Interactive Browser Playground (`GET /`):** Accessible HTML/CSS inspector (`light-dark()`, `<main>`, explicit labels, `:focus-visible`, `aria-live="polite"`) with live `/mcp` handshake & tool invocation tester, sandboxed `<iframe>` Skybridge widget preview, and copy-ready MCP client configurations.

## Architecture & Cloudflare Bindings

`minimal-mcp` is a self-contained, zero-database Hono Worker (`src/index.ts`) with full request observability and edge context from `request.cf`.

| Resource | Binding | Configuration | Purpose |
| --- | --- | --- | --- |
| **Worker Runtime** | — | `compatibility_flags: ["nodejs_compat"]` | Runs Streamable HTTP MCP JSON-RPC/SSE server and interactive HTML playground at the edge |
| **Observability** | — | `observability.logs` | Structured invocation and MCP request logging |

### Project Structure

```text
├── src/
│   ├── index.ts          # Hono router (/, /health, /mcp) & Worker export
│   ├── calc/evaluator.ts # Safe recursive-descent math expression evaluator
│   ├── mcp/
│   │   ├── server.ts     # Streamable HTTP MCP (2025-03-26) protocol handler
│   │   ├── tools.ts      # add, calculate, echo, time tool definitions & handlers
│   │   ├── resources.ts  # ui://widget/add.html & minimal-mcp://server-info
│   │   ├── prompts.ts    # calculate-expression & edge-diagnostics prompts
│   │   └── types.ts      # JSON-RPC & MCP TypeScript contracts
│   └── ui/
│       ├── playground.ts # Interactive browser MCP inspector UI
│       └── widget.ts     # Skybridge HTML widget for the `add` tool
└── test/                 # Vitest suites (app routes, evaluator, MCP protocol)
```

## HTTP Routes & MCP Reference

### HTTP Routes

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/` | Interactive MCP playground & Skybridge widget preview |
| `GET` | `/health` | Returns `{ status: "ok", name, version, protocolVersion, colo, timestamp }` |
| `POST` | `/mcp` | JSON-RPC 2.0 MCP endpoint (`initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/list`, `prompts/get`, `ping`) |
| `GET` | `/mcp` | Streamable HTTP SSE stream (`Accept: text/event-stream`) |
| `DELETE` | `/mcp` | Terminates an active MCP session |
| `OPTIONS` | `/mcp` | CORS preflight exposing `Mcp-Session-Id` and `MCP-Protocol-Version` |

### `curl` Examples

```bash
# Health check
curl https://minimal-mcp.kinlan-test.workers.dev/health

# MCP initialize handshake
curl -X POST https://minimal-mcp.kinlan-test.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-03-26",
      "capabilities": {},
      "clientInfo": { "name": "curl-test", "version": "1.0.0" }
    }
  }'

# Call the `calculate` tool
curl -X POST https://minimal-mcp.kinlan-test.workers.dev/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "calculate",
      "arguments": { "expression": "sqrt(144) + (7 * 6)" }
    }
  }'
```

### MCP Client Configuration

#### Streamable HTTP (`mcp_config.json`)

```json
{
  "mcpServers": {
    "minimal-mcp": {
      "url": "https://minimal-mcp.kinlan-test.workers.dev/mcp"
    }
  }
}
```

#### Claude Desktop (`claude_desktop_config.json` via `mcp-remote`)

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

## Configuration

`minimal-mcp` requires **no secrets or environment variables**.

## Local Development, Testing & Deployment

```bash
npm install

# Local Wrangler dev server
npm run dev

# Verification
npm run cf-typegen   # Generate worker-configuration.d.ts
npm run typecheck    # TypeScript check (tsc --noEmit)
npm test             # Run Vitest unit & MCP protocol tests
npm run build        # Dry-run Wrangler bundle into dist/
```

### Deployment

```bash
npm run deploy
```
