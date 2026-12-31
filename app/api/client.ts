import { confirmWrite, profileSchema, rosterSchema } from "./schemas.ts";
import type { Profile, Roster, SummaryRequest, AddRequest, PresentRequest, WithdrawRequest } from "./contract";

export type WriteRequest = { path: string; key: string } & (
  | { body: SummaryRequest; tag: string }
  | { body: AddRequest | PresentRequest | WithdrawRequest; tag?: never }
  | { path: "/api/demos"; body: Record<string, never>; tag?: never }
);

export function apiOrigin(value?: string) {
  if (!value?.trim()) return "";
  const url = new URL(value.trim());
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.pathname !== "/" || url.search || url.hash || url.username || url.password
  ) {
    throw new Error("VITE_API_ORIGIN must be an HTTP(S) origin without a path or credentials.");
  }
  return url.origin;
}

export function createClient(origin?: string, send: typeof fetch = fetch, timeoutMs = 12000) {
  const base = apiOrigin(origin);
  async function request(path: string, init: RequestInit, external?: AbortSignal) {
    const deadline = AbortSignal.timeout(timeoutMs);
    const signal = external ? AbortSignal.any([external, deadline]) : deadline;
    try {
      const response = await send(base + path, { ...init, signal });
      const data: unknown = await response.json().catch(() => null);
      signal.throwIfAborted();
      return { response, data };
    } catch (error) {
      if (deadline.aborted) throw new Error("Request timed out. Check your connection and try again.");
      throw error;
    }
  }

  function message(data: unknown) {
    return data && typeof data === "object" && "message" in data && typeof data.message === "string"
      ? data.message : "Could not load data from the API.";
  }

  async function read(path: string, signal?: AbortSignal) {
    const { response, data } = await request(path, { cache: "no-store" }, signal);
    if (!response.ok) throw new Error(message(data));
    return data;
  }

  return {
    async roster(signal?: AbortSignal): Promise<Roster> {
      const parsed = rosterSchema.safeParse(await read("/api/candidates", signal));
      if (!parsed.success) throw new Error("Expected at least one candidate and one recruiter with valid details.");
      return parsed.data;
    },
    async profile(path: string, signal?: AbortSignal): Promise<Profile> {
      const parsed = profileSchema.safeParse(await read(path, signal));
      if (!parsed.success || encodeURIComponent(parsed.data.id) !== path.split("?")[0].split("/").at(-1)) {
        throw new Error("Unexpected response from the profile API.");
      }
      return parsed.data;
    },
    async write(op: WriteRequest) {
      const { response, data } = await request(op.path, {
        method: op.tag ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": op.key,
          ...(op.tag ? { "If-Match": JSON.stringify(op.tag) } : {}),
        },
        body: JSON.stringify(op.body),
      });
      if (response.status >= 500 || response.status === 408) {
        if (data && typeof data === "object" && "requestId" in data && typeof data.requestId === "string") {
          console.warn("write_unconfirmed", data.requestId);
        }
        throw new Error("Write not confirmed.");
      }
      if (!response.ok) return { ok: false as const, status: response.status, message: message(data) };
      return { ok: true as const, status: response.status, ...confirmWrite(op.path, data) };
    },
  };
}
