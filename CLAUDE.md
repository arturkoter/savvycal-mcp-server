# SavvyCal MCP Server — Claude Code Context

## What this server does

This MCP server connects Claude to a SavvyCal account via the SavvyCal REST API. It enables listing, booking, and managing meetings and scheduling links in natural language.

## Authentication

All API calls require a personal access token set as the `SAVVYCAL_API_KEY` environment variable. This is configured in `.mcp.json` and never hardcoded. If API calls return 401, the token is missing or invalid.

## Key concepts

**Event** — a booked meeting. Has an `id`, `state` (scheduled or canceled), `starts_at`, `ends_at`, attendees, and optionally a conferencing join URL.

**Scheduling Link** — a bookable link you share with others (e.g. "30-minute intro call"). Identified by a `slug` (e.g. `intro-call`), not by ID. Has a `url` (the public booking page) and an `active` flag.

**Slot** — an available time window on a scheduling link. Has `starts_at` and `ends_at`. Slots are fetched per scheduling link and are only valid for that link's duration and availability rules.

## Tool chaining — correct workflows

**"When am I free?"**
1. `savvycal_list_scheduling_links` → find the relevant link and copy its `slug`
2. `savvycal_get_available_slots` with that `slug` → returns available times

**"Book a meeting"**
1. `savvycal_list_scheduling_links` → get the `slug`
2. `savvycal_get_available_slots` → confirm the desired time is available
3. `savvycal_create_event` with `link_slug`, `starts_at`, `name`, `email`

**"Cancel a meeting"**
1. `savvycal_list_events` → find the event and copy its `id`
2. `savvycal_cancel_event` with that `id`

**"Show my meetings this week"**
1. `savvycal_list_events` with `after` = start of week, `before` = end of week

## Date and time format

All dates and times must be ISO 8601 format. Examples:
- Date only: `"2026-04-01"`
- Date + time: `"2026-04-01T14:00:00Z"` (UTC) or `"2026-04-01T14:00:00+02:00"` (with offset)

The user's timezone is available via `savvycal_get_current_user` → `time_zone` field (e.g. `"America/New_York"`). Use this to convert natural language times ("next Tuesday at 3pm") to the correct ISO string before passing to tools.

## Pagination

`savvycal_list_events` and `savvycal_list_scheduling_links` return paginated results. If `metadata.after` is present in the response, more results exist. Pass it as `cursor_after` in the next call to get the next page. Default page size is 20.

## Response formats

All tools support `response_format: "markdown"` (default, human-readable) and `response_format: "json"` (structured data). Use markdown for conversational responses. Use JSON when you need to extract specific fields programmatically.

## Error handling

Errors are returned as `isError: true` with an actionable message. Common causes:
- **401** — invalid or missing API key
- **404** — wrong event ID or link slug
- **422** — invalid slot time (use `savvycal_get_available_slots` to find valid times first)
- **429** — rate limited, wait before retrying

## Transport

- **stdio** (default) — for Claude Code local use, configured via `.mcp.json`
- **HTTP** — set `TRANSPORT=http` env var, exposes `POST /mcp` on port 3000 (or `$PORT`)
