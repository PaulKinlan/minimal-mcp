import { describe, expect, it } from "vitest";
import { createApp } from "../src/index";

const app = createApp();
const dummyEnv = {} as Env;
const dummyCtx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

describe("HTTP endpoints (/ and /health)", () => {
  it("serves accessible interactive MCP playground HTML at GET /", async () => {
    const res = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/"),
      dummyEnv,
      dummyCtx,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/html");

    const html = await res.text();
    expect(html).toContain("<main");
    expect(html).toContain("light-dark(");
    expect(html).toContain(":focus-visible");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('<label for="tool-select">');
    expect(html).toContain('sandbox="allow-scripts"');
    expect(html).not.toContain("debugger;");
  });

  it("returns health metadata at GET /health", async () => {
    const res = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/health"),
      dummyEnv,
      dummyCtx,
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      name: string;
      protocolVersion: string;
    };
    expect(body.status).toBe("ok");
    expect(body.name).toBe("minimal-mcp");
    expect(body.protocolVersion).toBe("2025-03-26");
  });
});
