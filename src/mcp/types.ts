/**
 * Shared TypeScript types for JSON-RPC 2.0 and MCP Streamable HTTP (2025-03-26).
 */

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: JsonRpcId;
  result?: unknown;
  error?: JsonRpcError;
}

export interface EdgeCfMetadata {
  colo?: string;
  country?: string;
  city?: string;
  region?: string;
  timezone?: string;
  postalCode?: string;
  continent?: string;
  httpProtocol?: string;
  tlsVersion?: string;
}

export interface McpRequestContext {
  origin: string;
  now: Date;
  cf?: EdgeCfMetadata;
}

export interface McpContentItem {
  type: "text";
  text: string;
}

export interface McpToolResult {
  content: McpContentItem[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  _meta?: Record<string, unknown>;
  handler: (args: Record<string, unknown>, ctx: McpRequestContext) => McpToolResult;
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  read: (ctx: McpRequestContext) => {
    uri: string;
    mimeType: string;
    text: string;
  };
}

export interface McpPromptArgument {
  name: string;
  description: string;
  required?: boolean;
}

export interface McpPromptDefinition {
  name: string;
  title: string;
  description: string;
  arguments: McpPromptArgument[];
  get: (args: Record<string, string>) => {
    description: string;
    messages: Array<{
      role: "user" | "assistant";
      content: { type: "text"; text: string };
    }>;
  };
}

export class JsonRpcMethodError extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = "JsonRpcMethodError";
  }
}
