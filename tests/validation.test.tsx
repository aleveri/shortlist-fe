import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "../app/api/client.ts";

const op = { path: "/api/candidates/k1/summary?demo=main", tag: crypto.randomUUID(),
  body: { summary: "Updated", recruiterId: "r1" }, key: crypto.randomUUID() };

test("reject incomplete roster members, openings and applications before rendering", async () => {
  const profile = { id: "k1", name: "Lucia", role: "Support", summary: "",
    summaryTag: crypto.randomUUID(), reservation: null, openings: [], applications: [] };
  for (const data of [{ ...profile, openings: [{ id: "o1" }] },
    { ...profile, applications: [null] }, { ...profile, id: "k2" }]) {
    const api = createClient("", async () => Response.json(data));
    await assert.rejects(api.profile("/api/candidates/k1"), /Unexpected response/);
  }
  const api = createClient("", async () => Response.json({ candidates: [{}], recruiters: [{}] }));
  await assert.rejects(api.roster(), /valid details/);
});

test("HTML, mismatched actions, missing IDs and wrong applications never confirm writes", async () => {
  for (const response of [new Response("<html>"), Response.json({}),
    Response.json({ action: "present", applicationId: crypto.randomUUID() })]) {
    await assert.rejects(createClient("", async () => response).write(op));
  }
  const api = createClient("", async () => Response.json({ action: "withdraw", applicationId: crypto.randomUUID() }));
  await assert.rejects(api.write({ ...op, path: "/api/demos" }));
  await assert.rejects(api.write({ ...op, path: "/api/candidates/k1/applications/a/withdraw" }));
});

test("read and write deadlines abort pending fetches", async () => {
  const api = createClient("", (_, init) => new Promise<Response>((_, reject) => {
    init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason), { once: true });
  }), 15);
  const keepAlive = setTimeout(() => {}, 1500);
  try {
    await assert.rejects(api.roster(), /timed out/);
    await assert.rejects(api.write(op), /timed out/);
  } finally {
    clearTimeout(keepAlive);
  }
});
