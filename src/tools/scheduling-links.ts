import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../services/savvycal.js";
import {
  formatLinkMarkdown,
  formatSlotMarkdown,
  truncateIfNeeded,
} from "../services/formatters.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT, MAX_LIMIT } from "../constants.js";
 
export function registerSchedulingLinkTools(server: McpServer): void {
 
  // ── list_scheduling_links ──────────────────────────────────────────────────
  server.registerTool(
    "savvycal_list_scheduling_links",
    {
      title: "List SavvyCal Scheduling Links",
      description: `List all scheduling links in your SavvyCal account.
 
Use this to:
- See all your booking types (intro calls, consultations, etc.)
- Find a link slug to use with savvycal_get_available_slots or savvycal_create_event
- Check which links are currently active or inactive
 
Args:
  - limit (number, optional): Max links to return, 1–100 (default: 20)
  - cursor_after (string, optional): Pagination cursor from a previous response
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns: List of scheduling links with name, slug, duration, status, and URL.`,
      inputSchema: z.object({
        limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT).describe("Max links to return (default: 20)"),
        cursor_after: z.string().optional().describe("Pagination cursor for next page"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ limit, cursor_after, response_format }) => {
      try {
        const data = await api.listSchedulingLinks({ limit, cursor_after });
        const links = data.entries;
 
        if (links.length === 0) {
          return {
            content: [{ type: "text", text: "No scheduling links found in your account." }],
          };
        }
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            structuredContent: data,
          };
        }
 
        const hasMore = !!data.metadata.after;
        const lines = [
          `## Your Scheduling Links (${links.length} shown${hasMore ? ", more available" : ""})`,
          "",
          ...links.map((l: import("../types.js").SchedulingLink) => formatLinkMarkdown(l) + "\n"),
        ];
 
        if (hasMore) {
          lines.push(`---\n*More links available. Use \`cursor_after: "${data.metadata.after}"\` to get the next page.*`);
        }
 
        const text = truncateIfNeeded(lines.join("\n"), CHARACTER_LIMIT);
        return { content: [{ type: "text", text }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
 
  // ── get_available_slots ────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_get_available_slots",
    {
      title: "Get Available Slots",
      description: `Get available time slots for a scheduling link within a date range.
 
Use this to:
- Answer "when am I free for a 30-minute call next week?"
- Find valid times before booking with savvycal_create_event
- Show someone your open availability
 
Args:
  - link_slug (string, required): Scheduling link slug (e.g. "intro-call") — get from savvycal_list_scheduling_links
  - after (string, optional): ISO 8601 date — show slots after this date (defaults to now)
  - before (string, optional): ISO 8601 date — show slots before this date
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns: List of available time slots with start and end times.
 
Workflow: Use savvycal_list_scheduling_links to find the slug first, then call this tool.`,
      inputSchema: z.object({
        link_slug: z.string().min(1).describe("Scheduling link slug — get from savvycal_list_scheduling_links"),
        after: z.string().optional().describe("ISO 8601 date — show slots after this date"),
        before: z.string().optional().describe("ISO 8601 date — show slots before this date"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ link_slug, after, before, response_format }) => {
      try {
        const data = await api.getAvailableSlots({ slug: link_slug, after, before });
        const slots = data.entries;
 
        if (slots.length === 0) {
          return {
            content: [{
              type: "text",
              text: `No available slots found for link "${link_slug}" in the given date range. Try a wider date range or check if the link is active with savvycal_list_scheduling_links.`,
            }],
          };
        }
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            structuredContent: data,
          };
        }
 
        const lines = [
          `## Available Slots for \`${link_slug}\` (${slots.length} slots)`,
          "",
          ...slots.map((slot: import("../types.js").TimeSlot, i: number) => formatSlotMarkdown(slot, i)),
          "",
          `*Use the \`starts_at\` value with savvycal_create_event to book a slot.*`,
        ];
 
        const text = truncateIfNeeded(lines.join("\n"), CHARACTER_LIMIT);
        return { content: [{ type: "text", text }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
 
  // ── toggle_link ────────────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_toggle_link",
    {
      title: "Toggle Scheduling Link",
      description: `Enable or disable a SavvyCal scheduling link.
 
Use this to:
- Pause bookings while you're on holiday or unavailable
- Re-enable a link when you're ready to accept meetings again
 
Args:
  - link_slug (string, required): Scheduling link slug — get from savvycal_list_scheduling_links
  - active (boolean, required): true to enable the link, false to disable it
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns: The updated scheduling link with its new active state.`,
      inputSchema: z.object({
        link_slug: z.string().min(1).describe("Scheduling link slug — get from savvycal_list_scheduling_links"),
        active: z.boolean().describe("true to enable the link, false to disable it"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ link_slug, active, response_format }) => {
      try {
        const link = await api.toggleSchedulingLink(link_slug, active);
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(link, null, 2) }],
            structuredContent: link,
          };
        }
 
        const statusText = active ? "✅ enabled" : "⏸ disabled";
        return {
          content: [{
            type: "text",
            text: `Scheduling link "${link.name}" is now ${statusText}.\n\n${formatLinkMarkdown(link)}`,
          }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
}
 