// SavvyCal API resource types

export interface SavvyCalEvent {
  [key: string]: unknown;
  id: string;
  name: string;
  state: "scheduled" | "canceled";
  starts_at: string;
  ends_at: string;
  duration: number;
  time_zone: string;
  location: string | null;
  description: string | null;
  attendees: EventAttendee[];
  conferencing: EventConferencing | null;
  payment: EventPayment | null;
  scheduling_link: SchedulingLinkSummary | null;
  created_at: string;
  updated_at: string;
}

export interface EventAttendee {
  [key: string]: unknown;
  id: string;
  name: string;
  email: string;
  timezone: string | null;
}

export interface EventConferencing {
  [key: string]: unknown;
  provider: string;
  join_url: string | null;
  details: string | null;
}

export interface EventPayment {
  [key: string]: unknown;
  amount: number;
  currency: string;
  state: string;
}

export interface SchedulingLinkSummary {
  [key: string]: unknown;
  id: string;
  name: string;
  slug: string;
}

export interface SchedulingLink {
  [key: string]: unknown;
  id: string;
  name: string;
  private_name: string | null;
  slug: string;
  state: "active" | "pending" | "disabled";
  default_duration: number;
  durations: number[];
  description: string | null;
  increment: number;
  scope: { id: string; name: string; slug: string } | null;
}

export interface TimeSlot {
  [key: string]: unknown;
  starts_at: string;
  ends_at: string;
}

export interface CurrentUser {
  [key: string]: unknown;
  id: string;
  name: string;
  email: string;
  time_zone: string;
  avatar_url: string | null;
}

export interface PaginatedList<T> {
  [key: string]: unknown;
  entries: T[];
  metadata: {
    before: string | null;
    after: string | null;
    limit: number;
  };
}

export interface SavvyCalError {
  error: string;
  message?: string;
}

export type ResponseFormat = "markdown" | "json";
