import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as api from "../services/savvycal.js";
import { formatEventMarkdown, truncateIfNeeded } from "../services/formatters.js";
import { CHARACTER_LIMIT, DEFAULT_LIMIT, MAX_LIMIT } from "../constants.js";
 
export function registerEventTools(server: McpServer): void {
 
  // ── list_events ────────────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_list_events",
    {
      title: "List SavvyCal Events",
      description: `List scheduled (and canceled) meetings from your SavvyCal account.
 
Use this to answer questions like:
- "What meetings do I have this week?"
- "Show me all bookings in March"
- "Did anyone cancel recently?"
 
Args:
  - after (string, optional): ISO 8601 date — only return events starting after this date (e.g. "2026-03-01" or "2026-03-01T09:00:00Z")
  - before (string, optional): ISO 8601 date — only return events starting before this date
  - limit (number, optional): Max events to return, 1–100 (default: 20)
  - cursor_after (string, optional): Pagination cursor from a previous response's metadata.after field
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns (markdown): Formatted list of events with status, time, attendees, and join links.
Returns (json): Structured data with entries array and pagination metadata.
 
Examples:
  - "Show my next 5 meetings" → after=today's date, limit=5
  - "List all meetings this month" → after=start of month, before=end of month`,
      inputSchema: z.object({
        after: z.string().optional().describe("ISO 8601 date — show events starting after this date"),
        before: z.string().optional().describe("ISO 8601 date — show events starting before this date"),
        limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT).describe("Max events to return (default: 20, max: 100)"),
        cursor_after: z.string().optional().describe("Pagination cursor from a previous response to get the next page"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ after, before, limit, cursor_after, response_format }) => {
      try {
        const data = await api.listEvents({ after, before, limit, cursor_after });
        const events = data.entries;
 
        if (events.length === 0) {
          return {
            content: [{ type: "text", text: "No events found for the given filters." }],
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
          `## SavvyCal Events (${events.length} shown${hasMore ? ", more available" : ""})`,
          "",
          ...events.map((e: import("../types.js").SavvyCalEvent) => formatEventMarkdown(e) + "\n"),
        ];
 
        if (hasMore) {
          lines.push(`---\n*More events available. Use \`cursor_after: "${data.metadata.after}"\` to get the next page.*`);
        }
 
        const text = truncateIfNeeded(lines.join("\n"), CHARACTER_LIMIT);
        return { content: [{ type: "text", text }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
 
  // ── get_event ──────────────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_get_event",
    {
      title: "Get SavvyCal Event",
      description: `Fetch full details for a single SavvyCal event by its ID.
 
Use this to:
- Get the Zoom/Meet join link for a specific meeting
- Check all attendees for a booking
- Verify the status of a specific event
 
Args:
  - id (string, required): The event ID (e.g. "event_01ED74HMFGVZ92YVCWTD8Y8H6X") — get this from savvycal_list_events
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns: Full event details including conferencing join URL, all attendees, location, and payment info.`,
      inputSchema: z.object({
        id: z.string().min(1).describe("Event ID — get from savvycal_list_events"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ id, response_format }) => {
      try {
        const event = await api.getEvent(id);
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(event, null, 2) }],
            structuredContent: event,
          };
        }
 
        return { content: [{ type: "text", text: formatEventMarkdown(event) }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
 
  // ── cancel_event ───────────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_cancel_event",
    {
      title: "Cancel SavvyCal Event",
      description: `Cancel a scheduled SavvyCal event. This action cannot be undone.
 
Use this when:
- A meeting needs to be canceled
- A booking should be removed from your calendar
 
Args:
  - id (string, required): The event ID to cancel — get from savvycal_list_events
  - response_format ("markdown" | "json"): Output format (default: "markdown")
 
Returns: The updated event with state set to "canceled".
 
⚠️ This permanently cancels the meeting. The attendee may receive a cancellation notification.`,
      inputSchema: z.object({
        id: z.string().min(1).describe("Event ID to cancel — get from savvycal_list_events"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ id, response_format }) => {
      try {
        const event = await api.cancelEvent(id);
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(event, null, 2) }],
            structuredContent: event,
          };
        }
 
        return {
          content: [{
            type: "text",
            text: `✅ Event canceled successfully.\n\n${formatEventMarkdown(event)}`,
          }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
 
  // ── create_event ───────────────────────────────────────────────────────────
  server.registerTool(
    "savvycal_create_event",
    {
      title: "Create SavvyCal Event",
      description: `Book a meeting on a SavvyCal scheduling link for a specific time slot.
 
Use this to:
- Book a meeting on behalf of someone
- Schedule a meeting at a specific available slot
 
Args:
  - link_slug (string, required): Scheduling link slug (e.g. "intro-call") — get from savvycal_list_scheduling_links
  - starts_at (string, required): ISO 8601 datetime for the meeting start — must match an available slot from savvycal_get_available_slots
  - name (string, required): Full name of the attendee being booked
  - email (string, required): Email address of the attendee
  - description (string, optional): Optional note or message for the booking
 
Returns: The newly created event with all details including any conferencing join link.
 
Workflow: Use savvycal_list_scheduling_links to find the link slug, then savvycal_get_available_slots to find valid times, then this tool to book.`,
      inputSchema: z.object({
        link_slug: z.string().min(1).describe("Scheduling link slug — get from savvycal_list_scheduling_links"),
        starts_at: z.string().min(1).describe("ISO 8601 datetime for start of the meeting (must be an available slot)"),
        name: z.string().min(1).describe("Full name of the attendee"),
        email: z.string().email().describe("Email address of the attendee"),
        description: z.string().optional().describe("Optional note or message for the booking"),
        response_format: z.enum(["markdown", "json"]).default("markdown").describe("Output format"),
      }).strict(),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ link_slug, starts_at, name, email, description, response_format }) => {
      try {
        const event = await api.createEvent({ link_slug, starts_at, name, email, description });
 
        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(event, null, 2) }],
            structuredContent: event,
          };
        }
 
        return {
          content: [{
            type: "text",
            text: `✅ Meeting booked successfully!\n\n${formatEventMarkdown(event)}`,
          }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text", text: message }] };
      }
    }
  );
}
 