import type { Profile, Roster } from "./contract";

export type WriteRequest = { path: string; key: string; body: object; tag?: string };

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

export function createClient(origin?: string, send: typeof fetch = fetch) {
  const base = apiOrigin(origin);
  const read = async (path: string, signal?: AbortSignal) => {
    const response = await send(base + path, { cache: "no-store", signal });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(data?.message || "Could not load data from the API.");
    if (!data) throw new Error("Could not load data from the API.");
    return data;
  };

  return {
    async roster(signal?: AbortSignal): Promise<Roster> {
      const data = await read("/api/candidates", signal);
      if (!Array.isArray(data?.candidates) || !Array.isArray(data?.recruiters)) {
        throw new Error("Unexpected response from the candidates API.");
      }
      if (!data.candidates.length || !data.recruiters.length) {
        throw new Error("The workspace needs at least one candidate and one recruiter.");
      }
      return data;
    },
    async profile(path: string, signal?: AbortSignal): Promise<Profile> {
      const data = await read(path, signal);
      if (!Array.isArray(data?.openings) || !Array.isArray(data?.applications)) {
        throw new Error("Unexpected response from the profile API.");
      }
      return data;
    },
    write(op: WriteRequest) {
      return send(base + op.path, {
        method: op.tag ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": op.key,
          ...(op.tag ? { "If-Match": JSON.stringify(op.tag) } : {}),
        },
        body: JSON.stringify(op.body),
      });
    },
  };
}
