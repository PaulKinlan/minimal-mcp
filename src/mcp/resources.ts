import {
  ADD_WIDGET_HTML,
  ADD_WIDGET_MIME_TYPE,
  ADD_WIDGET_URI,
} from "../ui/widget";
import { MCP_TOOLS } from "./tools";
import type { McpRequestContext, McpResourceDefinition } from "./types";

export const SERVER_INFO_URI = "minimal-mcp://server-info";

export const MCP_RESOURCES: readonly McpResourceDefinition[] = [
  {
    uri: ADD_WIDGET_URI,
    name: "add-widget",
    title: "Add Widget (Skybridge UI)",
    description: "Interactive HTML Skybridge widget bound to the `add` tool.",
    mimeType: ADD_WIDGET_MIME_TYPE,
    read: () => ({
      uri: ADD_WIDGET_URI,
      mimeType: ADD_WIDGET_MIME_TYPE,
      text: ADD_WIDGET_HTML,
    }),
  },
  {
    uri: SERVER_INFO_URI,
    name: "server-info",
    title: "Server Metadata",
    description: "Runtime capabilities, tool directory, and Cloudflare edge context.",
    mimeType: "application/json",
    read: (ctx: McpRequestContext) => ({
      uri: SERVER_INFO_URI,
      mimeType: "application/json",
      text: JSON.stringify(
        {
          name: "minimal-mcp",
          version: "2.0.0",
          protocolVersion: "2025-03-26",
          endpoint: `${ctx.origin}/mcp`,
          tools: MCP_TOOLS.map((t) => ({ name: t.name, title: t.title })),
          edge: {
            colo: ctx.cf?.colo ?? "local",
            country: ctx.cf?.country ?? null,
            timezone: ctx.cf?.timezone ?? "UTC",
          },
          timestamp: ctx.now.toISOString(),
        },
        null,
        2,
      ),
    }),
  },
];

export function findResource(uri: string): McpResourceDefinition | undefined {
  return MCP_RESOURCES.find((resource) => resource.uri === uri);
}
