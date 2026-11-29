import { JsonRpcMethodError, type McpPromptDefinition } from "./types";

const JSON_RPC_INVALID_PARAMS = -32602;

export const MCP_PROMPTS: readonly McpPromptDefinition[] = [
  {
    name: "calculate-expression",
    title: "Evaluate Arithmetic Expression",
    description: "Guides the assistant to evaluate a mathematical expression safely with the `calculate` tool.",
    arguments: [
      {
        name: "expression",
        description: "The math expression to evaluate",
        required: true,
      },
    ],
    get: (args) => {
      const expression = args["expression"]?.trim();
      if (!expression) {
        throw new JsonRpcMethodError(
          JSON_RPC_INVALID_PARAMS,
          'Missing required prompt argument "expression"',
        );
      }
      return {
        description: "Evaluate a math expression using the `calculate` MCP tool",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Use the \`calculate\` tool to evaluate the expression \`${expression}\` and explain each step clearly.`,
            },
          },
        ],
      };
    },
  },
  {
    name: "edge-diagnostics",
    title: "Run Edge MCP Diagnostics",
    description: "Checks server connectivity, edge colo metadata, and basic math tools.",
    arguments: [
      {
        name: "timezone",
        description: "Optional IANA timezone to format the edge clock in",
        required: false,
      },
    ],
    get: (args) => {
      const timezone = args["timezone"]?.trim();
      const tzInstruction = timezone ? ` for timezone "${timezone}"` : "";
      return {
        description: "Run an end-to-end diagnostic across `time`, `echo`, and `add`",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: `Run a diagnostic check against minimal-mcp: 1) call \`time\`${tzInstruction}, 2) call \`echo\` with "ok", and 3) call \`add\` with a=7, b=35.`,
            },
          },
        ],
      };
    },
  },
];

export function findPrompt(name: string): McpPromptDefinition | undefined {
  return MCP_PROMPTS.find((prompt) => prompt.name === name);
}
