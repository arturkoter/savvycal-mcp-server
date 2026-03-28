import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../services/savvycal.js";
import { formatUserMarkdown } from "../services/formatters.js";

export function registerUserTools(server: McpServer): void {

  server.registerTool(
    "savvycal_get_current_user",
    {
      title: "Get Current SavvyCal User",
      description: `Fetch the profile of the currently authenticated SavvyCal user.

Use this to:
- Confirm the API connection is working
- Get the account's timezone (useful for interpreting event times correctly)
- See which account is connected

Args:
  - response_format ("markdown" | "json"): Output format (default: "markdown")

Returns: Name, email, and timezone of the authenticated account.`,
      inputSchema: z.object({
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ response_format }) => {
      try {
        const user = await api.getCurrentUser();

        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(user, null, 2) }],
            structuredContent: user,
          };
        }

        return {
          content: [{
            type: "text",
            text: `## Connected SavvyCal Account\n\n${formatUserMarkdown(user)}`,
          }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
}
