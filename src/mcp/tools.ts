import { evaluateExpression } from "../calc/evaluator";
import { ADD_WIDGET_URI } from "../ui/widget";
import {
  JsonRpcMethodError,
  type McpRequestContext,
  type McpToolDefinition,
  type McpToolResult,
} from "./types";

const JSON_RPC_INVALID_PARAMS = -32602;

function expectFiniteNumber(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new JsonRpcMethodError(
      JSON_RPC_INVALID_PARAMS,
      `Invalid parameter "${key}": expected a finite number`,
    );
  }
  return value;
}

function expectString(args: Record<string, unknown>, key: string, maxLength = 4096): string {
  const value = args[key];
  if (typeof value !== "string") {
    throw new JsonRpcMethodError(
      JSON_RPC_INVALID_PARAMS,
      `Invalid parameter "${key}": expected a string`,
    );
  }
  if (value.length > maxLength) {
    throw new JsonRpcMethodError(
      JSON_RPC_INVALID_PARAMS,
      `Invalid parameter "${key}": exceeds maximum length of ${maxLength}`,
    );
  }
  return value;
}

function handleAdd(args: Record<string, unknown>): McpToolResult {
  const a = expectFiniteNumber(args, "a");
  const b = expectFiniteNumber(args, "b");
  const answer = a + b;
  if (!Number.isFinite(answer)) {
    return {
      content: [{ type: "text", text: "Sum overflowed finite IEEE-754 range." }],
      isError: true,
    };
  }
  return {
    content: [
      {
        type: "text",
        text: `The sum of ${a} and ${b} is ${answer}`,
      },
    ],
    structuredContent: {
      a,
      b,
      answer,
    },
  };
}

function handleCalculate(args: Record<string, unknown>): McpToolResult {
  const expression = expectString(args, "expression", 512);
  try {
    const evaluated = evaluateExpression(expression);
    return {
      content: [
        {
          type: "text",
          text: `${evaluated.normalized} = ${evaluated.value}`,
        },
      ],
      structuredContent: {
        expression: evaluated.normalized,
        result: evaluated.value,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to evaluate expression";
    return {
      content: [{ type: "text", text: `Calculation error: ${message}` }],
      isError: true,
    };
  }
}

function handleEcho(args: Record<string, unknown>, ctx: McpRequestContext): McpToolResult {
  const message = expectString(args, "message", 4096);
  const uppercaseRaw = args["uppercase"];
  if (uppercaseRaw !== undefined && typeof uppercaseRaw !== "boolean") {
    throw new JsonRpcMethodError(
      JSON_RPC_INVALID_PARAMS,
      'Invalid parameter "uppercase": expected a boolean',
    );
  }
  const uppercase = uppercaseRaw === true;
  const output = uppercase ? message.toUpperCase() : message;
  const colo = ctx.cf?.colo ?? "local";
  const timestamp = ctx.now.toISOString();

  return {
    content: [{ type: "text", text: output }],
    structuredContent: {
      message: output,
      uppercase,
      length: output.length,
      colo,
      timestamp,
    },
  };
}

function formatInTimezone(date: Date, timeZone: string): string | null {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      dateStyle: "full",
      timeStyle: "long",
    }).format(date);
  } catch {
    return null;
  }
}

function handleTime(args: Record<string, unknown>, ctx: McpRequestContext): McpToolResult {
  const tzArg = args["timezone"];
  if (tzArg !== undefined && typeof tzArg !== "string") {
    throw new JsonRpcMethodError(
      JSON_RPC_INVALID_PARAMS,
      'Invalid parameter "timezone": expected an IANA timezone string',
    );
  }

  const effectiveTimezone = tzArg?.trim() || ctx.cf?.timezone || "UTC";
  const formatted = formatInTimezone(ctx.now, effectiveTimezone);
  if (tzArg !== undefined && tzArg.trim() !== "" && formatted === null) {
    return {
      content: [{ type: "text", text: `Unknown IANA timezone "${tzArg}".` }],
      isError: true,
    };
  }

  const resolvedTz = formatted ? effectiveTimezone : "UTC";
  const localTime = formatted ?? formatInTimezone(ctx.now, "UTC") ?? ctx.now.toISOString();
  const iso = ctx.now.toISOString();
  const colo = ctx.cf?.colo ?? "local";
  const country = ctx.cf?.country ?? null;
  const city = ctx.cf?.city ?? null;
  const region = ctx.cf?.region ?? null;
  const httpProtocol = ctx.cf?.httpProtocol ?? null;
  const tlsVersion = ctx.cf?.tlsVersion ?? null;

  return {
    content: [
      {
        type: "text",
        text: `UTC: ${iso} | ${resolvedTz}: ${localTime} | Edge colo: ${colo}${country ? ` (${country})` : ""}`,
      },
    ],
    structuredContent: {
      iso,
      unixMs: ctx.now.getTime(),
      timezone: resolvedTz,
      localTime,
      edge: {
        colo,
        country,
        city,
        region,
        continent: ctx.cf?.continent ?? null,
        postalCode: ctx.cf?.postalCode ?? null,
        httpProtocol,
        tlsVersion,
      },
    },
  };
}

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "add",
    title: "Add two numbers",
    description:
      "Adds two numbers together (a and b) and stores them in the 'answer' field.",
    _meta: {
      "openai/outputTemplate": ADD_WIDGET_URI,
      "openai/toolInvocation/invoking": "Displaying the adder",
      "openai/toolInvocation/invoked": "Displayed the adder",
      "openai/widgetAccessible": true,
    },
    inputSchema: {
      type: "object",
      properties: {
        a: { type: "number", description: "First number to add" },
        b: { type: "number", description: "Second number to add" },
      },
      required: ["a", "b"],
      additionalProperties: false,
    },
    handler: (args) => handleAdd(args),
  },
  {
    name: "calculate",
    title: "Calculate math expression",
    description:
      "Safely evaluates an arithmetic expression (supports +, -, *, /, %, ^, parentheses, pi, e, sqrt, abs, round, floor, ceil, min, max) without eval().",
    inputSchema: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "Arithmetic expression to evaluate, e.g. '(7 + 35) * 2'",
        },
      },
      required: ["expression"],
      additionalProperties: false,
    },
    handler: (args) => handleCalculate(args),
  },
  {
    name: "echo",
    title: "Echo message",
    description:
      "Echoes back the input message with optional uppercase transform and edge timestamp metadata.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string", description: "Message text to echo back" },
        uppercase: {
          type: "boolean",
          description: "If true, converts the echoed text to uppercase",
        },
      },
      required: ["message"],
      additionalProperties: false,
    },
    handler: handleEcho,
  },
  {
    name: "time",
    title: "Edge time & location",
    description:
      "Returns the current UTC timestamp, localized time, and Cloudflare edge metadata from request.cf.",
    inputSchema: {
      type: "object",
      properties: {
        timezone: {
          type: "string",
          description: "Optional IANA timezone name (e.g. 'America/New_York', 'Europe/London')",
        },
      },
      additionalProperties: false,
    },
    handler: handleTime,
  },
];

export function findTool(name: string): McpToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
