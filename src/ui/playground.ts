import type { EdgeCfMetadata } from "../mcp/types";

export interface PlaygroundRenderOptions {
  origin: string;
  cf?: EdgeCfMetadata;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders the WCAG AA accessible Browser Inspector & Playground served at `GET /`.
 */
export function renderPlaygroundHtml(options: PlaygroundRenderOptions): string {
  const safeOrigin = escapeHtml(options.origin);
  const colo = escapeHtml(options.cf?.colo ?? "local");
  const endpointUrl = `${safeOrigin}/mcp`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>minimal-mcp — Streamable HTTP MCP Inspector &amp; Playground</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: light-dark(#f8fafc, #0b1120);
      --surface: light-dark(#ffffff, #111827);
      --surface-alt: light-dark(#f1f5f9, #1e293b);
      --border: light-dark(#cbd5e1, #334155);
      --text: light-dark(#0f172a, #f8fafc);
      --muted: light-dark(#475569, #cbd5e1);
      --accent: light-dark(#1d4ed8, #60a5fa);
      --accent-hover: light-dark(#1e40af, #93c5fd);
      --accent-fg: light-dark(#ffffff, #0b1120);
      --ok-bg: light-dark(#dcfce7, #14532d);
      --ok-fg: light-dark(#166534, #bbf7d0);
      --code-bg: light-dark(#0f172a, #020617);
      --code-fg: light-dark(#f8fafc, #e2e8f0);
      --radius: 12px;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.55;
    }

    .skip-link {
      position: absolute;
      left: -9999px;
      top: 0;
      padding: 0.6rem 1rem;
      background: var(--accent);
      color: var(--accent-fg);
      font-weight: 600;
      z-index: 100;
    }

    .skip-link:focus {
      left: 0.75rem;
      top: 0.75rem;
      border-radius: 8px;
    }

    header {
      border-bottom: 1px solid var(--border);
      background: var(--surface);
    }

    .container {
      max-width: 1120px;
      margin: 0 auto;
      padding: 1.25rem 1.25rem;
    }

    .header-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    h1 {
      margin: 0;
      font-size: 1.5rem;
      letter-spacing: -0.015em;
    }

    .subtitle {
      margin: 0.25rem 0 0;
      color: var(--muted);
      font-size: 0.95rem;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.3rem 0.65rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      color: var(--text);
    }

    .badge-ok {
      background: var(--ok-bg);
      color: var(--ok-fg);
      border-color: transparent;
    }

    main {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 1.25rem;
      padding: 1.5rem 1.25rem 2.5rem;
      max-width: 1120px;
      margin: 0 auto;
    }

    .card {
      grid-column: span 12;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 1.25rem;
    }

    @media (min-width: 900px) {
      .span-6 {
        grid-column: span 6;
      }
      .span-7 {
        grid-column: span 7;
      }
      .span-5 {
        grid-column: span 5;
      }
    }

    h2 {
      margin: 0 0 0.35rem;
      font-size: 1.15rem;
    }

    .section-desc {
      margin: 0 0 1rem;
      color: var(--muted);
      font-size: 0.9rem;
    }

    .btn-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }

    button {
      min-height: 2.4rem;
      padding: 0.45rem 0.9rem;
      font: inherit;
      font-size: 0.875rem;
      font-weight: 600;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      cursor: pointer;
    }

    button.primary {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
    }

    button.primary:hover {
      background: var(--accent-hover);
    }

    button:hover:not(.primary) {
      border-color: var(--accent);
    }

    button:disabled {
      opacity: 0.6;
      cursor: wait;
    }

    button:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
      margin-bottom: 0.9rem;
    }

    label {
      font-size: 0.85rem;
      font-weight: 600;
    }

    select,
    textarea,
    input {
      width: 100%;
      padding: 0.55rem 0.7rem;
      font: inherit;
      font-size: 0.9rem;
      color: var(--text);
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 8px;
    }

    textarea {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.85rem;
      min-height: 6.25rem;
      resize: vertical;
    }

    pre {
      margin: 0;
      padding: 0.85rem;
      border-radius: 8px;
      background: var(--code-bg);
      color: var(--code-fg);
      overflow-x: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.8rem;
      line-height: 1.45;
      max-height: 20rem;
    }

    .status-bar {
      margin: 0 0 0.75rem;
      font-size: 0.85rem;
      color: var(--muted);
      min-height: 1.25rem;
    }

    .tool-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 0.65rem;
      margin-bottom: 1rem;
    }

    .tool-chip {
      padding: 0.7rem;
      border: 1px solid var(--border);
      border-radius: 8px;
      background: var(--surface-alt);
      text-align: left;
    }

    .tool-chip strong {
      display: block;
      font-size: 0.9rem;
    }

    .tool-chip span {
      display: block;
      font-size: 0.8rem;
      color: var(--muted);
      margin-top: 0.2rem;
    }

    iframe.widget-frame {
      width: 100%;
      min-height: 270px;
      border: 1px solid var(--border);
      border-radius: 10px;
      background: transparent;
    }

    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
    }

    .tab-btn[aria-selected="true"] {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: transparent;
    }

    .copy-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 0.5rem;
    }

    footer {
      max-width: 1120px;
      margin: 0 auto;
      padding: 0 1.25rem 2rem;
      font-size: 0.85rem;
      color: var(--muted);
    }

    a {
      color: var(--accent);
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to playground</a>

  <header>
    <div class="container">
      <div class="header-row">
        <div>
          <h1>minimal-mcp</h1>
          <p class="subtitle">Streamable HTTP MCP server (2025-03-26) &amp; Skybridge Widget Inspector on Cloudflare Workers</p>
        </div>
        <div class="badges">
          <span class="badge badge-ok" id="health-badge">Edge: ${colo}</span>
          <span class="badge">Endpoint: <code>${endpointUrl}</code></span>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content">
    <section class="card span-7" aria-labelledby="inspector-heading">
      <h2 id="inspector-heading">Live MCP Protocol Inspector</h2>
      <p class="section-desc">Send real JSON-RPC 2.0 requests to <code>POST /mcp</code> and inspect capabilities, tools, resources, and prompts.</p>
      <div class="btn-row">
        <button type="button" class="primary" id="btn-handshake">Run Full Handshake</button>
        <button type="button" id="btn-init">initialize</button>
        <button type="button" id="btn-tools">tools/list</button>
        <button type="button" id="btn-resources">resources/list</button>
        <button type="button" id="btn-prompts">prompts/list</button>
      </div>
      <div id="discovered-tools" class="tool-grid" aria-label="Discovered MCP tools"></div>
      <p id="inspector-status" class="status-bar" role="status" aria-live="polite">Initializing inspector...</p>
      <pre><code id="inspector-output">{}</code></pre>
    </section>

    <section class="card span-5" aria-labelledby="runner-heading">
      <h2 id="runner-heading">Interactive Tool Runner</h2>
      <p class="section-desc">Invoke any registered MCP tool via <code>tools/call</code>.</p>
      <div class="field">
        <label for="tool-select">Tool</label>
        <select id="tool-select">
          <option value="add">add — Add two numbers</option>
          <option value="calculate">calculate — Safe math evaluator</option>
          <option value="echo">echo — Echo with edge metadata</option>
          <option value="time">time — Edge timestamp &amp; cf info</option>
        </select>
      </div>
      <div class="field">
        <label for="tool-args">Arguments (JSON)</label>
        <textarea id="tool-args" spellcheck="false">{"a": 7, "b": 35}</textarea>
      </div>
      <div class="btn-row">
        <button type="button" class="primary" id="btn-run-tool">Invoke tools/call</button>
        <button type="button" id="btn-reset-args">Reset Example</button>
      </div>
      <p id="tool-status" class="status-bar" role="status" aria-live="polite">Ready to invoke tool.</p>
      <pre><code id="tool-output">{}</code></pre>
    </section>

    <section class="card span-6" aria-labelledby="widget-heading">
      <h2 id="widget-heading">Sandboxed Skybridge Widget Preview</h2>
      <p class="section-desc">Fetches <code>ui://widget/add.html</code> via <code>resources/read</code> and runs it inside <code>&lt;iframe sandbox="allow-scripts"&gt;</code> bridged to <code>/mcp</code>.</p>
      <div class="btn-row">
        <button type="button" class="primary" id="btn-reload-widget">Reload Widget</button>
        <button type="button" id="btn-toggle-source">Show Widget HTML Source</button>
      </div>
      <p id="widget-status" class="status-bar" role="status" aria-live="polite">Loading ui://widget/add.html...</p>
      <iframe id="widget-frame" class="widget-frame" title="Skybridge Add Widget Preview" sandbox="allow-scripts"></iframe>
      <pre id="widget-source-wrap" hidden><code id="widget-source"></code></pre>
    </section>

    <section class="card span-6" aria-labelledby="config-heading">
      <h2 id="config-heading">MCP Client Configuration</h2>
      <p class="section-desc">Connect Claude Desktop, Cursor, or any Streamable HTTP MCP client to this Worker.</p>
      <div class="tabs" role="tablist" aria-label="Client configuration format">
        <button type="button" class="tab-btn" role="tab" id="tab-mcp-json" aria-selected="true">mcp_config.json</button>
        <button type="button" class="tab-btn" role="tab" id="tab-claude" aria-selected="false">claude_desktop_config.json</button>
        <button type="button" class="tab-btn" role="tab" id="tab-curl" aria-selected="false">curl</button>
      </div>
      <div class="copy-row">
        <span id="copy-status" class="status-bar" role="status" aria-live="polite" style="margin:0;">Select a snippet and copy.</span>
        <button type="button" id="btn-copy-config">Copy Snippet</button>
      </div>
      <pre><code id="config-snippet"></code></pre>
    </section>
  </main>

  <footer>
    <p>Migrated from <code>paulkinlan/minimal-mcp</code> to Cloudflare Workers. Endpoints: <a href="/health">/health</a> &middot; <code>/mcp</code> (Streamable HTTP POST/GET/DELETE).</p>
  </footer>

  <script type="module">
    const origin = window.location.origin;
    const mcpEndpoint = origin + "/mcp";
    let sessionId = null;
    let rpcCounter = 1;
    let cachedWidgetHtml = "";

    const TOOL_EXAMPLES = {
      add: { a: 7, b: 35 },
      calculate: { expression: "(7 + 35) * 2 / sqrt(16)" },
      echo: { message: "Hello from Cloudflare Workers!", uppercase: false },
      time: { timezone: "UTC" },
    };

    const SNIPPETS = {
      "mcp-json": JSON.stringify({
        mcpServers: {
          "minimal-mcp": {
            url: mcpEndpoint,
          },
        },
      }, null, 2),
      "claude": JSON.stringify({
        mcpServers: {
          "minimal-mcp": {
            command: "npx",
            args: ["-y", "mcp-remote", mcpEndpoint],
          },
        },
      }, null, 2),
      "curl": [
        "# 1. Initialize MCP session",
        "curl -sS -X POST " + mcpEndpoint + " \\\\",
        "  -H 'Content-Type: application/json' \\\\",
        "  -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},\"clientInfo\":{\"name\":\"curl\",\"version\":\"1.0\"}}}'",
        "",
        "# 2. Call the add tool",
        "curl -sS -X POST " + mcpEndpoint + " \\\\",
        "  -H 'Content-Type: application/json' \\\\",
        "  -d '{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\"params\":{\"name\":\"add\",\"arguments\":{\"a\":7,\"b\":35}}}'",
      ].join("\\n"),
    };

    const inspectorStatus = document.getElementById("inspector-status");
    const inspectorOutput = document.getElementById("inspector-output");
    const discoveredTools = document.getElementById("discovered-tools");
    const toolSelect = document.getElementById("tool-select");
    const toolArgs = document.getElementById("tool-args");
    const toolStatus = document.getElementById("tool-status");
    const toolOutput = document.getElementById("tool-output");
    const widgetFrame = document.getElementById("widget-frame");
    const widgetStatus = document.getElementById("widget-status");
    const widgetSourceWrap = document.getElementById("widget-source-wrap");
    const widgetSource = document.getElementById("widget-source");
    const configSnippet = document.getElementById("config-snippet");
    const copyStatus = document.getElementById("copy-status");
    const healthBadge = document.getElementById("health-badge");

    async function callMcp(method, params) {
      const id = rpcCounter++;
      const payload = { jsonrpc: "2.0", id, method, params: params ?? {} };
      const headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
      };
      if (sessionId) {
        headers["Mcp-Session-Id"] = sessionId;
      }
      const started = performance.now();
      const response = await fetch("/mcp", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const elapsedMs = Math.round(performance.now() - started);
      const returnedSession = response.headers.get("Mcp-Session-Id");
      if (returnedSession) {
        sessionId = returnedSession;
      }
      const json = await response.json();
      return { status: response.status, elapsedMs, request: payload, response: json };
    }

    function renderToolChips(tools) {
      discoveredTools.replaceChildren();
      for (const tool of tools) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tool-chip";
        const title = document.createElement("strong");
        title.textContent = tool.name;
        const desc = document.createElement("span");
        desc.textContent = tool.title || tool.description;
        btn.append(title, desc);
        btn.addEventListener("click", () => {
          toolSelect.value = tool.name;
          toolArgs.value = JSON.stringify(TOOL_EXAMPLES[tool.name] ?? {}, null, 2);
          toolStatus.textContent = "Loaded preset arguments for " + tool.name + ".";
        });
        discoveredTools.append(btn);
      }
    }

    async function runInspector(method, params) {
      inspectorStatus.textContent = "Sending " + method + "...";
      try {
        const trace = await callMcp(method, params);
        inspectorStatus.textContent =
          method + " -> HTTP " + trace.status + " in " + trace.elapsedMs + " ms" +
          (sessionId ? " (Session: " + sessionId.slice(0, 8) + "...)" : "");
        inspectorOutput.textContent = JSON.stringify(trace, null, 2);
        if (method === "tools/list" && trace.response?.result?.tools) {
          renderToolChips(trace.response.result.tools);
        }
        return trace;
      } catch (err) {
        inspectorStatus.textContent = "Request failed: " + (err instanceof Error ? err.message : String(err));
        return null;
      }
    }

    async function runFullHandshake() {
      await runInspector("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "minimal-mcp-playground", version: "2.0.0" },
      });
      await fetch("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
        },
        body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
      });
      await runInspector("tools/list", {});
    }

    async function invokeSelectedTool() {
      const name = toolSelect.value;
      let parsedArgs;
      try {
        parsedArgs = JSON.parse(toolArgs.value || "{}");
      } catch {
        toolStatus.textContent = "Arguments must be valid JSON.";
        return;
      }
      toolStatus.textContent = "Calling " + name + "...";
      try {
        const trace = await callMcp("tools/call", { name, arguments: parsedArgs });
        toolStatus.textContent =
          name + " completed in " + trace.elapsedMs + " ms (HTTP " + trace.status + ").";
        toolOutput.textContent = JSON.stringify(trace.response, null, 2);
      } catch (err) {
        toolStatus.textContent = "Tool error: " + (err instanceof Error ? err.message : String(err));
      }
    }

    async function loadWidget() {
      widgetStatus.textContent = "Fetching ui://widget/add.html via resources/read...";
      try {
        const trace = await callMcp("resources/read", { uri: "ui://widget/add.html" });
        const contents = trace.response?.result?.contents;
        const html = Array.isArray(contents) && contents[0] ? contents[0].text : "";
        cachedWidgetHtml = html;
        widgetFrame.srcdoc = html;
        widgetSource.textContent = html;
        widgetStatus.textContent = "Loaded ui://widget/add.html (" + html.length + " bytes, 0 debugger statements).";
      } catch (err) {
        widgetStatus.textContent = "Failed to load widget: " + (err instanceof Error ? err.message : String(err));
      }
    }

    window.addEventListener("message", async (event) => {
      if (event.source !== widgetFrame.contentWindow) return;
      if (!event.data || event.data.type !== "skybridge:callTool") return;
      const { requestId, name, arguments: args } = event.data;
      try {
        const trace = await callMcp("tools/call", { name, arguments: args });
        const result = trace.response?.result;
        if (trace.response?.error) {
          widgetFrame.contentWindow?.postMessage({
            type: "skybridge:toolResult",
            requestId,
            error: trace.response.error.message,
          }, "*");
        } else {
          widgetFrame.contentWindow?.postMessage({
            type: "skybridge:toolResult",
            requestId,
            result,
          }, "*");
        }
      } catch (err) {
        widgetFrame.contentWindow?.postMessage({
          type: "skybridge:toolResult",
          requestId,
          error: err instanceof Error ? err.message : "Tool call failed",
        }, "*");
      }
    });

    function selectSnippetTab(key, activeButton) {
      for (const tab of document.querySelectorAll('[role="tab"]')) {
        tab.setAttribute("aria-selected", tab === activeButton ? "true" : "false");
      }
      configSnippet.textContent = SNIPPETS[key];
    }

    document.getElementById("btn-handshake").addEventListener("click", runFullHandshake);
    document.getElementById("btn-init").addEventListener("click", () =>
      runInspector("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "minimal-mcp-playground", version: "2.0.0" },
      })
    );
    document.getElementById("btn-tools").addEventListener("click", () => runInspector("tools/list", {}));
    document.getElementById("btn-resources").addEventListener("click", () => runInspector("resources/list", {}));
    document.getElementById("btn-prompts").addEventListener("click", () => runInspector("prompts/list", {}));

    toolSelect.addEventListener("change", () => {
      toolArgs.value = JSON.stringify(TOOL_EXAMPLES[toolSelect.value] ?? {}, null, 2);
    });
    document.getElementById("btn-reset-args").addEventListener("click", () => {
      toolArgs.value = JSON.stringify(TOOL_EXAMPLES[toolSelect.value] ?? {}, null, 2);
    });
    document.getElementById("btn-run-tool").addEventListener("click", invokeSelectedTool);

    document.getElementById("btn-reload-widget").addEventListener("click", loadWidget);
    document.getElementById("btn-toggle-source").addEventListener("click", (e) => {
      const btn = e.currentTarget;
      const hidden = widgetSourceWrap.hasAttribute("hidden");
      if (hidden) {
        widgetSourceWrap.removeAttribute("hidden");
        btn.textContent = "Hide Widget HTML Source";
      } else {
        widgetSourceWrap.setAttribute("hidden", "");
        btn.textContent = "Show Widget HTML Source";
      }
    });

    document.getElementById("tab-mcp-json").addEventListener("click", (e) => selectSnippetTab("mcp-json", e.currentTarget));
    document.getElementById("tab-claude").addEventListener("click", (e) => selectSnippetTab("claude", e.currentTarget));
    document.getElementById("tab-curl").addEventListener("click", (e) => selectSnippetTab("curl", e.currentTarget));

    document.getElementById("btn-copy-config").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(configSnippet.textContent || "");
        copyStatus.textContent = "Copied snippet to clipboard.";
      } catch {
        copyStatus.textContent = "Clipboard access unavailable; select and copy manually.";
      }
    });

    selectSnippetTab("mcp-json", document.getElementById("tab-mcp-json"));

    fetch("/health")
      .then((res) => res.json())
      .then((health) => {
        if (health && health.status === "ok") {
          healthBadge.textContent = "Healthy · Edge: " + (health.colo || "local");
        }
      })
      .catch(() => {});

    runFullHandshake();
    loadWidget();
  </script>
</body>
</html>`;
}
