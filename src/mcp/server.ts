import { MCP_PROMPTS, findPrompt } from "./prompts";
import { MCP_RESOURCES, findResource } from "./resources";
import { MCP_TOOLS, findTool } from "./tools";
import {
  JsonRpcMethodError,
  type JsonRpcId,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type McpRequestContext,
} from "./types";

export const SERVER_NAME = "minimal-mcp";
export const SERVER_VERSION = "2.0.0";
export const DEFAULT_PROTOCOL_VERSION = "2025-03-26";
export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

const JSON_RPC_PARSE_ERROR = -32700;
const JSON_RPC_INVALID_REQUEST = -32600;
const JSON_RPC_METHOD_NOT_FOUND = -32601;
const JSON_RPC_INVALID_PARAMS = -32602;
const JSON_RPC_INTERNAL_ERROR = -32603;
const MCP_RESOURCE_NOT_FOUND = -32002;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function makeErrorResponse(
  id: JsonRpcId,
  code: number,
  message: string,
  data?: unknown,
): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

function makeResultResponse(id: JsonRpcId, result: unknown): JsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    result,
  };
}

function negotiateProtocolVersion(params: Record<string, unknown> | undefined): string {
  const requested = params?.["protocolVersion"];
  if (
    typeof requested === "string" &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
  ) {
    return requested;
  }
  return DEFAULT_PROTOCOL_VERSION;
}

function dispatchMethod(
  method: string,
  params: Record<string, unknown> | undefined,
  ctx: McpRequestContext,
): unknown {
  switch (method) {
    case "initialize": {
      const protocolVersion = negotiateProtocolVersion(params);
      return {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
        instructions:
          "minimal-mcp on Cloudflare Workers. Use `add` (with Skybridge widget ui://widget/add.html), `calculate`, `echo`, and `time`.",
      };
    }

    case "ping":
      return {};

    case "tools/list":
      return {
        tools: MCP_TOOLS.map((tool) => ({
          name: tool.name,
          title: tool.title,
          description: tool.description,
          inputSchema: tool.inputSchema,
          ...(tool._meta ? { _meta: tool._meta } : {}),
        })),
      };

    case "tools/call": {
      const name = params?.["name"];
      if (typeof name !== "string" || !name.trim()) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          'Missing or invalid "name" parameter for tools/call',
        );
      }
      const tool = findTool(name);
      if (!tool) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          `Unknown tool: "${name}"`,
        );
      }
      const rawArgs = params?.["arguments"];
      if (rawArgs !== undefined && !isRecord(rawArgs)) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          'Invalid "arguments" parameter: expected a JSON object',
        );
      }
      return tool.handler(rawArgs ?? {}, ctx);
    }

    case "resources/list":
      return {
        resources: MCP_RESOURCES.map((resource) => ({
          uri: resource.uri,
          name: resource.name,
          title: resource.title,
          description: resource.description,
          mimeType: resource.mimeType,
        })),
      };

    case "resources/read": {
      const uri = params?.["uri"];
      if (typeof uri !== "string" || !uri.trim()) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          'Missing or invalid "uri" parameter for resources/read',
        );
      }
      const resource = findResource(uri);
      if (!resource) {
        throw new JsonRpcMethodError(
          MCP_RESOURCE_NOT_FOUND,
          `Resource not found: "${uri}"`,
        );
      }
      return {
        contents: [resource.read(ctx)],
      };
    }

    case "prompts/list":
      return {
        prompts: MCP_PROMPTS.map((prompt) => ({
          name: prompt.name,
          title: prompt.title,
          description: prompt.description,
          arguments: prompt.arguments,
        })),
      };

    case "prompts/get": {
      const name = params?.["name"];
      if (typeof name !== "string" || !name.trim()) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          'Missing or invalid "name" parameter for prompts/get',
        );
      }
      const prompt = findPrompt(name);
      if (!prompt) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          `Unknown prompt: "${name}"`,
        );
      }
      const rawArgs = params?.["arguments"];
      const stringArgs: Record<string, string> = {};
      if (rawArgs !== undefined) {
        if (!isRecord(rawArgs)) {
          throw new JsonRpcMethodError(
            JSON_RPC_INVALID_PARAMS,
            'Invalid "arguments" parameter: expected a string-valued object',
          );
        }
        for (const [key, value] of Object.entries(rawArgs)) {
          if (typeof value !== "string") {
            throw new JsonRpcMethodError(
              JSON_RPC_INVALID_PARAMS,
              `Prompt argument "${key}" must be a string`,
            );
          }
          stringArgs[key] = value;
        }
      }
      return prompt.get(stringArgs);
    }

    default:
      throw new JsonRpcMethodError(
        JSON_RPC_METHOD_NOT_FOUND,
        `Method not found: "${method}"`,
      );
  }
}

function processSingleMessage(
  raw: unknown,
  ctx: McpRequestContext,
): { response: JsonRpcResponse | null; isInitialize: boolean; protocolVersion?: string } {
  if (!isRecord(raw)) {
    return {
      response: makeErrorResponse(null, JSON_RPC_INVALID_REQUEST, "Invalid JSON-RPC request object"),
      isInitialize: false,
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(raw, "id") && raw["id"] !== undefined;
  const rawId = raw["id"];
  const id: JsonRpcId =
    rawId === null || typeof rawId === "string" || typeof rawId === "number" ? rawId : null;

  if (raw["jsonrpc"] !== "2.0" || typeof raw["method"] !== "string" || raw["method"].length === 0) {
    return {
      response: makeErrorResponse(id, JSON_RPC_INVALID_REQUEST, "Invalid JSON-RPC 2.0 request"),
      isInitialize: false,
    };
  }

  const method = raw["method"];
  const params = raw["params"];
  if (params !== undefined && !isRecord(params)) {
    if (!hasId) return { response: null, isInitialize: false };
    return {
      response: makeErrorResponse(id, JSON_RPC_INVALID_PARAMS, "Params must be an object"),
      isInitialize: false,
    };
  }

  // Notifications have no `id` and expect no JSON-RPC response body (HTTP 202 Accepted).
  if (!hasId || method.startsWith("notifications/")) {
    return { response: null, isInitialize: false };
  }

  try {
    const req = raw as unknown as JsonRpcRequest;
    const result = dispatchMethod(req.method, params, ctx);
    const protocolVersion =
      req.method === "initialize" && isRecord(result) && typeof result["protocolVersion"] === "string"
        ? result["protocolVersion"]
        : undefined;
    return {
      response: makeResultResponse(id, result),
      isInitialize: req.method === "initialize",
      protocolVersion,
    };
  } catch (error) {
    if (error instanceof JsonRpcMethodError) {
      return {
        response: makeErrorResponse(id, error.code, error.message, error.data),
        isInitialize: false,
      };
    }
    const message = error instanceof Error ? error.message : "Internal server error";
    console.error(JSON.stringify({ message: "mcp method error", method, error: message }));
    return {
      response: makeErrorResponse(id, JSON_RPC_INTERNAL_ERROR, message),
      isInitialize: false,
    };
  }
}

/**
 * Handles Streamable HTTP `POST /mcp` JSON-RPC 2.0 requests, notifications, and batches.
 */
export async function handleMcpPost(request: Request, ctx: McpRequestContext): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      makeErrorResponse(null, JSON_RPC_PARSE_ERROR, "Parse error: invalid JSON body"),
      { status: 400 },
    );
  }

  const incomingSessionId = request.headers.get("Mcp-Session-Id");

  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      return Response.json(
        makeErrorResponse(null, JSON_RPC_INVALID_REQUEST, "Empty JSON-RPC batch is not allowed"),
        { status: 400 },
      );
    }

    const responses: JsonRpcResponse[] = [];
    let sessionId = incomingSessionId;
    let negotiatedVersion: string | undefined;

    for (const item of payload) {
      const outcome = processSingleMessage(item, ctx);
      if (outcome.isInitialize) {
        sessionId = sessionId ?? crypto.randomUUID();
        negotiatedVersion = outcome.protocolVersion;
      }
      if (outcome.response) {
        responses.push(outcome.response);
      }
    }

    const headers = new Headers();
    if (sessionId) headers.set("Mcp-Session-Id", sessionId);
    if (negotiatedVersion) headers.set("MCP-Protocol-Version", negotiatedVersion);

    if (responses.length === 0) {
      return new Response(null, { status: 202, headers });
    }
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify(responses), { status: 200, headers });
  }

  const outcome = processSingleMessage(payload, ctx);
  const headers = new Headers();
  const sessionId = outcome.isInitialize
    ? incomingSessionId ?? crypto.randomUUID()
    : incomingSessionId;

  if (sessionId) headers.set("Mcp-Session-Id", sessionId);
  if (outcome.protocolVersion) {
    headers.set("MCP-Protocol-Version", outcome.protocolVersion);
  }

  if (!outcome.response) {
    return new Response(null, { status: 202, headers });
  }

  const accept = request.headers.get("Accept") ?? "";
  // If a caller strictly requests text/event-stream without application/json, wrap in SSE.
  if (accept.includes("text/event-stream") && !accept.includes("application/json")) {
    headers.set("Content-Type", "text/event-stream; charset=utf-8");
    headers.set("Cache-Control", "no-cache, no-transform");
    const sseBody = `event: message\ndata: ${JSON.stringify(outcome.response)}\n\n`;
    return new Response(sseBody, { status: 200, headers });
  }

  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(outcome.response), { status: 200, headers });
}

/**
 * Handles Streamable HTTP `GET /mcp` (optional SSE notification stream per MCP 2025-03-26).
 */
export function handleMcpGet(request: Request): Response {
  const accept = request.headers.get("Accept") ?? "";
  if (accept.includes("text/event-stream")) {
    const eventId = crypto.randomUUID();
    const sessionId = request.headers.get("Mcp-Session-Id");
    const headers = new Headers({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    });
    if (sessionId) {
      headers.set("Mcp-Session-Id", sessionId);
    }
    const body = `id: ${eventId}\nretry: 10000\n: mcp-streamable-http ready\n\n`;
    return new Response(body, { status: 200, headers });
  }

  return Response.json(
    {
      error: "Method Not Allowed",
      message:
        "Send JSON-RPC 2.0 requests via POST /mcp, or set Accept: text/event-stream for GET /mcp.",
      protocolVersion: DEFAULT_PROTOCOL_VERSION,
    },
    {
      status: 405,
      headers: {
        Allow: "POST, GET, DELETE, OPTIONS",
      },
    },
  );
}

/**
 * Handles Streamable HTTP `DELETE /mcp` session termination.
 */
export function handleMcpDelete(request: Request): Response {
  const sessionId = request.headers.get("Mcp-Session-Id");
  return Response.json(
    {
      terminated: true,
      sessionId: sessionId ?? null,
    },
    { status: 200 },
  );
}
