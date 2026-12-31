import assert from "node:assert/strict";
import test from "node:test";
import { apiOrigin, createClient } from "../app/api/client.ts";

const roster = {
  candidates: [{ id: "person1", name: "Taylor Example", role: "Support" }],
  recruiters: [{ id: "agent1", name: "Alex" }],
};

test("the API client accepts a relative API or an explicit origin", () => {
  assert.equal(apiOrigin(), "");
  assert.equal(apiOrigin("  "), "");
  assert.equal(apiOrigin("https://api.example/"), "https://api.example");
  assert.equal(apiOrigin("http://localhost:8787"), "http://localhost:8787");
  for (const input of ["data:,x", "https://api.example/api", "https://api.example/?token=x"]) {
    assert.throws(() => apiOrigin(input));
  }
});

test("the roster and profile use the same base URL and preserve the demo ID", async () => {
  const urls: string[] = [];
  const client = createClient("https://api.example", async (url, options) => {
    urls.push(String(url));
    assert.equal(options?.cache, "no-store");
    return Response.json(urls.length === 1 ? roster : { ...roster.candidates[0], summary: "", summaryTag: crypto.randomUUID(), reservation: null, openings: [], applications: [] });
  });
  assert.deepEqual(await client.roster(), roster);
  await client.profile("/api/candidates/person1?demo=demo1");
  assert.deepEqual(urls, [
    "https://api.example/api/candidates",
    "https://api.example/api/candidates/person1?demo=demo1",
  ]);
});

test("summary edits quote If-Match and preserve the original request key on retry", async () => {
  const calls: RequestInit[] = [];
  const client = createClient("", async (url, init) => {
    assert.equal(url, "/api/candidates/person1/summary");
    calls.push(init!);
    return Response.json({ action: "summary", applicationId: null });
  });
  const save = {
    path: "/api/candidates/person1/summary",
    key: crypto.randomUUID(),
    body: { summary: "Support", recruiterId: "agent1" },
    tag: crypto.randomUUID(),
  };
  await client.write(save);
  await client.write(save);
  assert.deepEqual(calls[0].headers, calls[1].headers);
  assert.equal(calls[0].body, calls[1].body);
  assert.equal(calls[0].method, "PUT");
  const headers = new Headers(calls[0].headers);
  assert.equal(headers.get("If-Match"), JSON.stringify(save.tag));
  assert.equal(headers.get("Idempotency-Key"), save.key);
  assert.equal(calls[0].body, JSON.stringify(save.body));
});

test("draft requests preserve the backend's actionable conflict message", async () => {
  const api = createClient("", async (_, init) => {
    assert.equal(init?.method, "POST");
    assert.equal(new Headers(init?.headers).has("If-Match"), false);
    return Response.json({ message: "Withdraw the presentation first." }, { status: 409 });
  });
  const res = await api.write({
    path: "/api/candidates/person1/applications",
    key: crypto.randomUUID(),
    body: { openingId: "job1", recruiterId: "agent1" },
  });
  assert.equal(res.status, 409);
  assert.ok(!res.ok);
  assert.equal(res.message, "Withdraw the presentation first.");
});

test("empty or unavailable roster fails before the workspace renders", async () => {
  const empty = createClient("", async () => Response.json({ ...roster, recruiters: [] }));
  await assert.rejects(empty.roster(), /one recruiter/);
  const down = createClient("", async () => Response.json({ message: "Busy" }, { status: 503 }));
  await assert.rejects(down.roster(), /Busy/);
});

test("only a validated profile for the same demo and page can satisfy a 304", async () => {
  const path = "/api/candidates/person1?demo=one&historyPage=1";
  const profile = { ...roster.candidates[0], summary: "", summaryTag: crypto.randomUUID(),
    reservation: null, openings: [], applications: [] };
  const seen: (string | null)[] = [];
  const client = createClient("", async (_, options) => {
    seen.push(new Headers(options?.headers).get("If-None-Match"));
    if (seen.length === 1) return Response.json(profile, { headers: { ETag: '"first"' } });
    if (seen.length === 2) return Response.json({}, { headers: { ETag: '"invalid"' } });
    return new Response(null, { status: 304 });
  });
  const original = await client.profile(path);
  await assert.rejects(client.profile(path), /Unexpected response/);
  assert.equal(await client.profile(path), original);
  await assert.rejects(client.profile(path.replace("one", "two")));
  await assert.rejects(client.profile(path.replace("Page=1", "Page=2")));
  assert.deepEqual(seen, [null, '"first"', '"first"', null, null]);
});
