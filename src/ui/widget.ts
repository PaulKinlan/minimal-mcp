/**
 * Skybridge UI widget HTML for the `add` tool (`ui://widget/add.html`).
 * Cleaned of the stray `debugger;` from the Val Town original, styled with
 * `light-dark()`, accessible labels, `:focus-visible`, and `aria-live` feedback.
 */
export const ADD_WIDGET_URI = "ui://widget/add.html";
export const ADD_WIDGET_MIME_TYPE = "text/html+skybridge";

export const ADD_WIDGET_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Minimal MCP Adder Widget</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: light-dark(#f8fafc, #0f172a);
      --card: light-dark(#ffffff, #1e293b);
      --border: light-dark(#cbd5e1, #334155);
      --text: light-dark(#0f172a, #f1f5f9);
      --muted: light-dark(#475569, #94a3b8);
      --accent: light-dark(#2563eb, #60a5fa);
      --accent-fg: light-dark(#ffffff, #0f172a);
      --input-bg: light-dark(#ffffff, #0f172a);
      --answer-bg: light-dark(#eff6ff, #172554);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 1rem;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }

    #add-root {
      max-width: 34rem;
      margin: 0 auto;
      padding: 1.25rem;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 1px 3px rgb(0 0 0 / 0.08);
    }

    .widget-title {
      margin: 0 0 0.25rem;
      font-size: 1rem;
      font-weight: 600;
    }

    .widget-subtitle {
      margin: 0 0 1rem;
      font-size: 0.875rem;
      color: var(--muted);
    }

    .adder-row {
      display: grid;
      grid-template-columns: 1fr auto 1fr auto 1fr;
      gap: 0.625rem;
      align-items: end;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 0;
    }

    label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--muted);
    }

    input[type="number"] {
      width: 100%;
      min-height: 2.5rem;
      padding: 0.45rem 0.6rem;
      font: inherit;
      font-variant-numeric: tabular-nums;
      color: var(--text);
      background: var(--input-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
    }

    input[readonly] {
      background: var(--answer-bg);
      font-weight: 600;
    }

    .symbol {
      padding-bottom: 0.55rem;
      font-weight: 700;
      color: var(--muted);
      text-align: center;
      user-select: none;
    }

    .actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-top: 1rem;
    }

    button {
      min-height: 2.5rem;
      padding: 0.5rem 1rem;
      font: inherit;
      font-weight: 600;
      color: var(--accent-fg);
      background: var(--accent);
      border: none;
      border-radius: 8px;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.6;
      cursor: wait;
    }

    input:focus-visible,
    button:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .status {
      margin: 0;
      font-size: 0.875rem;
      color: var(--muted);
    }

    @media (max-width: 520px) {
      .adder-row {
        grid-template-columns: 1fr;
      }
      .symbol {
        padding-bottom: 0;
        text-align: left;
      }
    }
  </style>
</head>
<body>
  <div id="add-root">
    <h1 class="widget-title">MCP Adder Widget</h1>
    <p class="widget-subtitle">Executes the server-side <code>add</code> MCP tool via Skybridge.</p>
    <div class="adder-row">
      <div class="field">
        <label for="aEl">Value A</label>
        <input type="number" id="aEl" value="0" step="any">
      </div>
      <span class="symbol" aria-hidden="true">+</span>
      <div class="field">
        <label for="bEl">Value B</label>
        <input type="number" id="bEl" value="0" step="any">
      </div>
      <span class="symbol" aria-hidden="true">=</span>
      <div class="field">
        <label for="answerEl">Answer</label>
        <input type="number" id="answerEl" readonly aria-readonly="true">
      </div>
    </div>
    <div class="actions">
      <button type="button" id="add-button">Add via MCP</button>
      <p id="statusEl" class="status" role="status" aria-live="polite">Ready</p>
    </div>
  </div>
  <script>
    const aEl = document.getElementById("aEl");
    const bEl = document.getElementById("bEl");
    const answerEl = document.getElementById("answerEl");
    const button = document.getElementById("add-button");
    const statusEl = document.getElementById("statusEl");

    function applyToolOutput(output) {
      if (!output || typeof output !== "object") return;
      if (typeof output.a === "number") aEl.value = String(output.a);
      if (typeof output.b === "number") bEl.value = String(output.b);
      if (typeof output.answer === "number") {
        answerEl.value = String(output.answer);
        statusEl.textContent = output.a + " + " + output.b + " = " + output.answer;
      }
    }

    if (window.openai && window.openai.toolOutput) {
      applyToolOutput(window.openai.toolOutput);
    }

    window.addEventListener("openai:set_globals", (event) => {
      const globals = event && event.detail ? event.detail.globals : undefined;
      const value = globals ? globals["toolOutput"] : undefined;
      if (value === undefined) return;
      applyToolOutput((window.openai && window.openai.toolOutput) || value);
    }, { passive: true });

    async function callAddTool(a, b) {
      if (window.openai && typeof window.openai.callTool === "function") {
        return await window.openai.callTool("add", { a, b });
      }
      return await new Promise((resolve, reject) => {
        const requestId = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? "widget-" + crypto.randomUUID()
          : "widget-" + Date.now();
        const onMessage = (event) => {
          if (!event.data || event.data.type !== "skybridge:toolResult" || event.data.requestId !== requestId) {
            return;
          }
          window.removeEventListener("message", onMessage);
          if (event.data.error) {
            reject(new Error(event.data.error));
          } else {
            resolve(event.data.result);
          }
        };
        window.addEventListener("message", onMessage);
        window.parent.postMessage({
          type: "skybridge:callTool",
          requestId,
          name: "add",
          arguments: { a, b },
        }, "*");
      });
    }

    button.addEventListener("click", async () => {
      const a = Number(aEl.value);
      const b = Number(bEl.value);
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        statusEl.textContent = "Please enter valid finite numbers.";
        return;
      }
      button.disabled = true;
      statusEl.textContent = "Calling add tool...";
      try {
        const response = await callAddTool(a, b);
        const output = response && response.structuredContent ? response.structuredContent : response;
        applyToolOutput(output);
      } catch (err) {
        statusEl.textContent = err instanceof Error ? err.message : "Tool call failed";
      } finally {
        button.disabled = false;
      }
    });
  </script>
</body>
</html>`;
