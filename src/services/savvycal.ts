import { SAVVYCAL_API_BASE } from "../constants.js";
import type {
  SavvyCalEvent,
  SchedulingLink,
  TimeSlot,
  CurrentUser,
  PaginatedList,
} from "../types.js";

function getApiKey(): string {
  const key = process.env.SAVVYCAL_API_KEY;
  if (!key) {
    throw new Error(
      "SAVVYCAL_API_KEY environment variable is not set. " +
      "Create a personal access token at SavvyCal → Settings → Developer Settings, " +
      "then set it as SAVVYCAL_API_KEY."
    );
  }
  return key;
}

async function request<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: Record<string, unknown>,
  params?: Record<string, string | number | boolean>
): Promise<T> {
  const apiKey = getApiKey();

  const url = new URL(`${SAVVYCAL_API_BASE}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const response = await fetch(url.toString(), {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    let errorMessage = `SavvyCal API error: ${response.status} ${response.statusText}`;
    try {
      const errorBody = await response.json() as { error?: string; message?: string };
      if (errorBody.error || errorBody.message) {
        errorMessage = `SavvyCal API error: ${errorBody.error || errorBody.message}`;
      }
    } catch {
      // ignore JSON parse error, use status message
    }

    if (response.status === 401) {
      errorMessage = "Authentication failed. Check that your SAVVYCAL_API_KEY is correct and active.";
    } else if (response.status === 403) {
      errorMessage = "Access denied. Your API token does not have permission for this action.";
    } else if (response.status === 404) {
      errorMessage = `Resource not found. Check that the ID or slug is correct. Path: ${path}`;
    } else if (response.status === 429) {
      errorMessage = "Rate limit exceeded. Wait a moment before retrying.";
    }

    throw new Error(errorMessage);
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
}

// Events
export async function listEvents(params: {
  after?: string;
  before?: string;
  limit?: number;
  cursor_after?: string;
}): Promise<PaginatedList<SavvyCalEvent>> {
  const queryParams: Record<string, string | number | boolean> = {};
  if (params.after) queryParams.after = params.after;
  if (params.before) queryParams.before = params.before;
  if (params.limit) queryParams.limit = params.limit;
  if (params.cursor_after) queryParams.after = params.cursor_after;

  return request<PaginatedList<SavvyCalEvent>>("/events", "GET", undefined, queryParams);
}

export async function getEvent(id: string): Promise<SavvyCalEvent> {
  return request<SavvyCalEvent>(`/events/${id}`);
}

export async function cancelEvent(id: string): Promise<SavvyCalEvent> {
  return request<SavvyCalEvent>(`/events/${id}/cancel`, "POST");
}

export async function createEvent(params: {
  link_slug: string;
  starts_at: string;
  name: string;
  email: string;
  description?: string;
}): Promise<SavvyCalEvent> {
  const { link_slug, ...body } = params;
  return request<SavvyCalEvent>(`/links/${link_slug}/events`, "POST", body);
}

// Scheduling Links
export async function listSchedulingLinks(params: {
  limit?: number;
  cursor_after?: string;
}): Promise<PaginatedList<SchedulingLink>> {
  const queryParams: Record<string, string | number | boolean> = {};
  if (params.limit) queryParams.limit = params.limit;
  if (params.cursor_after) queryParams.after = params.cursor_after;

  return request<PaginatedList<SchedulingLink>>("/links", "GET", undefined, queryParams);
}

export async function getSchedulingLink(slug: string): Promise<SchedulingLink> {
  return request<SchedulingLink>(`/links/${slug}`);
}

export async function getAvailableSlots(params: {
  slug: string;
  after?: string;
  before?: string;
}): Promise<{ entries: TimeSlot[] }> {
  const queryParams: Record<string, string | number | boolean> = {};
  if (params.after) queryParams.after = params.after;
  if (params.before) queryParams.before = params.before;

  return request<{ entries: TimeSlot[] }>(
    `/links/${params.slug}/slots`,
    "GET",
    undefined,
    queryParams
  );
}

export async function toggleSchedulingLink(
  slug: string,
  active: boolean  // maps to state: active/disabled
): Promise<SchedulingLink> {
  return request<SchedulingLink>(`/links/${slug}`, "PATCH", { state: active ? "active" : "disabled" });
}

// Current User
export async function getCurrentUser(): Promise<CurrentUser> {
  return request<CurrentUser>("/me");
}
