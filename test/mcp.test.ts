import { describe, expect, it } from "vitest";
import { createApp } from "../src/index";

const app = createApp();
const dummyEnv = {} as Env;
const dummyCtx = {
  waitUntil: () => {},
  passThroughOnException: () => {},
} as unknown as ExecutionContext;

async function postMcp(
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  return app.fetch(
    new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    dummyEnv,
    dummyCtx,
  );
}

describe("MCP Streamable HTTP server (/mcp)", () => {
  it("handles initialize and sets Mcp-Session-Id header", async () => {
    const res = await postMcp({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "vitest", version: "1.0.0" },
      },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Mcp-Session-Id")).toBeTruthy();
    expect(res.headers.get("MCP-Protocol-Version")).toBe("2025-03-26");

    const data = (await res.json()) as {
      jsonrpc: string;
      id: number;
      result: {
        protocolVersion: string;
        serverInfo: { name: string; version: string };
        capabilities: Record<string, unknown>;
      };
    };

    expect(data.jsonrpc).toBe("2.0");
    expect(data.id).toBe(1);
    expect(data.result.protocolVersion).toBe("2025-03-26");
    expect(data.result.serverInfo.name).toBe("minimal-mcp");
    expect(data.result.capabilities).toHaveProperty("tools");
    expect(data.result.capabilities).toHaveProperty("resources");
    expect(data.result.capabilities).toHaveProperty("prompts");
  });

  it("handles notifications/initialized with 202 Accepted", async () => {
    const res = await postMcp({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    });

    expect(res.status).toBe(202);
    expect(await res.text()).toBe("");
  });

  it("lists tools including add with Skybridge metadata", async () => {
    const res = await postMcp({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });

    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      result: {
        tools: Array<{
          name: string;
          _meta?: Record<string, unknown>;
        }>;
      };
    };
    const names = data.result.tools.map((t) => t.name);
    expect(names).toEqual(["add", "calculate", "echo", "time"]);

    const addTool = data.result.tools.find((t) => t.name === "add");
    expect(addTool?._meta?.["openai/outputTemplate"]).toBe("ui://widget/add.html");
    expect(addTool?._meta?.["openai/widgetAccessible"]).toBe(true);
  });

  it("executes add, calculate, echo, and time tools", async () => {
    const addRes = await postMcp({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "add", arguments: { a: 7, b: 35 } },
    });
    const addJson = (await addRes.json()) as {
      result: { content: Array<{ text: string }>; structuredContent: { answer: number } };
    };
    expect(addRes.status).toBe(200);
    expect(addJson.result.structuredContent.answer).toBe(42);
    expect(addJson.result.content[0]?.text).toContain("42");

    const calcRes = await postMcp({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "calculate", arguments: { expression: "(7 + 35) * 2" } },
    });
    const calcJson = (await calcRes.json()) as {
      result: { structuredContent: { result: number } };
    };
    expect(calcJson.result.structuredContent.result).toBe(84);

    const calcErrRes = await postMcp({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "calculate", arguments: { expression: "1 / 0" } },
    });
    const calcErrJson = (await calcErrRes.json()) as {
      result: { isError: boolean; content: Array<{ text: string }> };
    };
    expect(calcErrJson.result.isError).toBe(true);
    expect(calcErrJson.result.content[0]?.text).toContain("Division by zero");

    const echoRes = await postMcp({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "echo", arguments: { message: "hello edge", uppercase: true } },
    });
    const echoJson = (await echoRes.json()) as {
      result: { content: Array<{ text: string }>; structuredContent: { message: string } };
    };
    expect(echoJson.result.content[0]?.text).toBe("HELLO EDGE");

    const cfReq = new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "time", arguments: { timezone: "UTC" } },
      }),
    });
    Object.defineProperty(cfReq, "cf", {
      value: { colo: "LHR", country: "GB", timezone: "Europe/London" },
    });
    const timeRes = await app.fetch(cfReq, dummyEnv, dummyCtx);
    const timeJson = (await timeRes.json()) as {
      result: { structuredContent: { edge: { colo: string; country: string } } };
    };
    expect(timeJson.result.structuredContent.edge.colo).toBe("LHR");
    expect(timeJson.result.structuredContent.edge.country).toBe("GB");
  });

  it("lists and reads resources with clean Skybridge HTML (no debugger)", async () => {
    const listRes = await postMcp({
      jsonrpc: "2.0",
      id: 8,
      method: "resources/list",
    });
    const listJson = (await listRes.json()) as {
      result: { resources: Array<{ uri: string; mimeType: string }> };
    };
    expect(listJson.result.resources.map((r) => r.uri)).toContain("ui://widget/add.html");

    const readRes = await postMcp({
      jsonrpc: "2.0",
      id: 9,
      method: "resources/read",
      params: { uri: "ui://widget/add.html" },
    });
    const readJson = (await readRes.json()) as {
      result: { contents: Array<{ uri: string; mimeType: string; text: string }> };
    };
    const widget = readJson.result.contents[0];
    expect(widget?.uri).toBe("ui://widget/add.html");
    expect(widget?.mimeType).toBe("text/html+skybridge");
    expect(widget?.text).toContain("window.openai");
    expect(widget?.text).not.toContain("debugger");

    const missingRes = await postMcp({
      jsonrpc: "2.0",
      id: 10,
      method: "resources/read",
      params: { uri: "ui://widget/does-not-exist.html" },
    });
    const missingJson = (await missingRes.json()) as { error: { code: number } };
    expect(missingJson.error.code).toBe(-32002);
  });

  it("lists and gets prompts", async () => {
    const listRes = await postMcp({
      jsonrpc: "2.0",
      id: 11,
      method: "prompts/list",
    });
    const listJson = (await listRes.json()) as {
      result: { prompts: Array<{ name: string }> };
    };
    expect(listJson.result.prompts.map((p) => p.name)).toContain("calculate-expression");

    const getRes = await postMcp({
      jsonrpc: "2.0",
      id: 12,
      method: "prompts/get",
      params: { name: "calculate-expression", arguments: { expression: "6 * 7" } },
    });
    const getJson = (await getRes.json()) as {
      result: { messages: Array<{ content: { text: string } }> };
    };
    expect(getJson.result.messages[0]?.content.text).toContain("6 * 7");
  });

  it("returns proper JSON-RPC errors for invalid JSON, methods, and params", async () => {
    const parseErr = await postMcp("{not-json");
    expect(parseErr.status).toBe(400);
    const parseJson = (await parseErr.json()) as { error: { code: number } };
    expect(parseJson.error.code).toBe(-32700);

    const methodErr = await postMcp({ jsonrpc: "2.0", id: 13, method: "nope/unknown" });
    const methodJson = (await methodErr.json()) as { error: { code: number } };
    expect(methodJson.error.code).toBe(-32601);

    const paramErr = await postMcp({
      jsonrpc: "2.0",
      id: 14,
      method: "tools/call",
      params: { name: "add", arguments: { a: "not-a-number", b: 2 } },
    });
    const paramJson = (await paramErr.json()) as { error: { code: number } };
    expect(paramJson.error.code).toBe(-32602);
  });

  it("supports SSE on GET /mcp, session DELETE /mcp, and CORS OPTIONS /mcp", async () => {
    const sseRes = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", {
        method: "GET",
        headers: { Accept: "text/event-stream", "Mcp-Session-Id": "sess-123" },
      }),
      dummyEnv,
      dummyCtx,
    );
    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get("Content-Type")).toContain("text/event-stream");
    expect(sseRes.headers.get("Mcp-Session-Id")).toBe("sess-123");

    const plainGet = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", { method: "GET" }),
      dummyEnv,
      dummyCtx,
    );
    expect(plainGet.status).toBe(405);

    const delRes = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", {
        method: "DELETE",
        headers: { "Mcp-Session-Id": "sess-123" },
      }),
      dummyEnv,
      dummyCtx,
    );
    expect(delRes.status).toBe(200);
    const delJson = (await delRes.json()) as { terminated: boolean; sessionId: string };
    expect(delJson).toEqual({ terminated: true, sessionId: "sess-123" });

    const optRes = await app.fetch(
      new Request("https://minimal-mcp.kinlan-test.workers.dev/mcp", { method: "OPTIONS" }),
      dummyEnv,
      dummyCtx,
    );
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
