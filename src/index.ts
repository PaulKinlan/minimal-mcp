import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  DEFAULT_PROTOCOL_VERSION,
  SERVER_NAME,
  SERVER_VERSION,
  handleMcpDelete,
  handleMcpGet,
  handleMcpPost,
} from "./mcp/server";
import type { EdgeCfMetadata, McpRequestContext } from "./mcp/types";
import { renderPlaygroundHtml } from "./ui/playground";

function extractCfMetadata(request: Request): EdgeCfMetadata | undefined {
  const raw = (request as Request & { cf?: Record<string, unknown> }).cf;
  if (!raw || typeof raw !== "object") {
    return undefined;
  }
  const str = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  };
  return {
    colo: str("colo"),
    country: str("country"),
    city: str("city"),
    region: str("region"),
    timezone: str("timezone"),
    postalCode: str("postalCode"),
    continent: str("continent"),
    httpProtocol: str("httpProtocol"),
    tlsVersion: str("tlsVersion"),
  };
}

function buildRequestContext(request: Request): McpRequestContext {
  const url = new URL(request.url);
  return {
    origin: url.origin,
    now: new Date(),
    cf: extractCfMetadata(request),
  };
}

export function createApp(): Hono<{ Bindings: Env }> {
  const app = new Hono<{ Bindings: Env }>();

  app.use(
    "/mcp",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "Accept",
        "Mcp-Session-Id",
        "MCP-Protocol-Version",
      ],
      exposeHeaders: ["Mcp-Session-Id", "MCP-Protocol-Version"],
    }),
  );

  app.get("/", (c) => {
    const ctx = buildRequestContext(c.req.raw);
    const html = renderPlaygroundHtml({ origin: ctx.origin, cf: ctx.cf });
    return c.html(html);
  });

  app.get("/health", (c) => {
    const ctx = buildRequestContext(c.req.raw);
    return c.json({
      status: "ok",
      name: SERVER_NAME,
      version: SERVER_VERSION,
      protocolVersion: DEFAULT_PROTOCOL_VERSION,
      colo: ctx.cf?.colo ?? "local",
      timestamp: ctx.now.toISOString(),
    });
  });

  app.post("/mcp", async (c) => {
    const ctx = buildRequestContext(c.req.raw);
    console.log(
      JSON.stringify({
        message: "mcp post request",
        colo: ctx.cf?.colo ?? "local",
        sessionId: c.req.header("Mcp-Session-Id") ?? null,
      }),
    );
    return handleMcpPost(c.req.raw, ctx);
  });

  app.get("/mcp", (c) => handleMcpGet(c.req.raw));
  app.delete("/mcp", (c) => handleMcpDelete(c.req.raw));

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        message: "unhandled worker error",
        path: new URL(c.req.url).pathname,
        error: err.message,
      }),
    );
    return c.json({ error: "Internal server error" }, 500);
  });

  return app;
}

const app = createApp();

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> | Response {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
