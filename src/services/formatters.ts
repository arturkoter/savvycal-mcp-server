import type { SavvyCalEvent, SchedulingLink, TimeSlot, CurrentUser } from "../types.js";

export function formatDateTime(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return date.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}

export function formatEventMarkdown(event: SavvyCalEvent): string {
  const lines: string[] = [
    `### ${event.name || "Meeting"} (${event.id})`,
    `- **Status**: ${event.state === "scheduled" ? "✅ Scheduled" : "❌ Canceled"}`,
    `- **When**: ${formatDateTime(event.starts_at)} → ${formatDateTime(event.ends_at)}`,
    `- **Duration**: ${formatDuration(event.duration)}`,
  ];

  if (event.attendees.length > 0) {
    const attendeeList = event.attendees
      .map((a) => `${a.name} (${a.email})`)
      .join(", ");
    lines.push(`- **Attendees**: ${attendeeList}`);
  }

  if (event.conferencing?.join_url) {
    lines.push(`- **Join URL**: ${event.conferencing.join_url}`);
  }

  if (event.location) {
    lines.push(`- **Location**: ${event.location}`);
  }

  if (event.scheduling_link) {
    lines.push(`- **Booking link**: ${event.scheduling_link.name} (\`${event.scheduling_link.slug}\`)`);
  }

  return lines.join("\n");
}

export function formatLinkMarkdown(link: SchedulingLink): string {
  const statusEmoji = link.state === "active" ? "✅" : link.state === "pending" ? "⏳" : "⏸";
  const url = `https://savvycal.com/me/${link.slug}`;
  const lines: string[] = [
    `### ${link.name} (\`${link.slug}\`)`,
    `- **Status**: ${statusEmoji} ${link.state.charAt(0).toUpperCase() + link.state.slice(1)}`,
    `- **Default duration**: ${formatDuration(link.default_duration)}`,
    `- **Available durations**: ${link.durations.map(formatDuration).join(", ")}`,
    `- **URL**: ${url}`,
  ];

  if (link.description) {
    lines.push(`- **Description**: ${link.description}`);
  }

  if (link.scope) {
    lines.push(`- **Scope**: ${link.scope.name}`);
  }

  return lines.join("\n");
}

export function formatSlotMarkdown(slot: TimeSlot, index: number, timezone?: string): string {
  return `${index + 1}. **${formatDateTime(slot.starts_at, timezone)}** → ${formatDateTime(slot.ends_at, timezone)}`;
}

export function formatUserMarkdown(user: CurrentUser): string {
  return [
    `**Name**: ${user.name}`,
    `**Email**: ${user.email}`,
    `**Timezone**: ${user.time_zone}`,
  ].join("\n");
}

export function truncateIfNeeded(text: string, limit: number): string {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + `\n\n...[truncated — ${text.length - limit} characters omitted. Use pagination to see more.]`;
}
