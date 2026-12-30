import { z } from "zod";
import type { Profile, Roster, WriteResult } from "./contract";

const text = z.string().min(1);
const named = z.object({ id: text, name: text });
const person = named.extend({ role: text });
export const rosterSchema: z.ZodType<Roster> = z.object({
  candidates: z.array(person).min(1),
  recruiters: z.array(named).min(1),
});
const application = z.object({
  id: text, opening: text, actor: text.nullable(), changed: text,
  snapshot: z.string().nullable(), status: z.enum(["draft", "presented", "withdrawn"]),
});
const blocker = z.object({
  code: z.enum(["OPENING_CLOSED", "ALREADY_DRAFT", "ALREADY_PRESENTED",
    "RESERVED_FOR_CLIENT", "SUMMARY_REQUIRED", "APPLICATION_WITHDRAWN"]),
  message: text, shortMessage: text.optional(),
  action: z.enum(["choose", "review", "reservation", "edit"]),
});
const job = z.object({
  id: text, clientId: text, client: text, title: text, status: z.enum(["open", "closed"]),
  active: application.nullable(), canAdd: z.boolean(), canPresent: z.boolean(),
  canWithdraw: z.boolean(), addBlockers: z.array(blocker), presentBlockers: z.array(blocker),
});
export const profileSchema: z.ZodType<Profile> = person.extend({
  summary: z.string(), summaryTag: z.string().uuid(),
  applications: z.array(application), openings: z.array(job),
  reservation: z.object({ clientId: text, name: text, applicationIds: z.array(text).min(1) }).nullable(),
});
const result: z.ZodType<WriteResult> = z.object({
  action: z.enum(["add", "present", "withdraw", "summary"]),
  applicationId: z.string().uuid().nullable(),
});

export function confirmWrite(path: string, data: unknown) {
  const route = path.split("?")[0];
  if (route === "/api/demos") return z.object({ id: z.string().uuid() }).parse(data);
  const parsed = result.parse(data);
  const parts = route.split("/");
  const action = parts.at(-1) === "applications" ? "add" : parts.at(-1);
  if (parsed.action !== action ||
      (action === "summary") !== (parsed.applicationId === null) ||
      ((action === "present" || action === "withdraw") && parsed.applicationId !== parts.at(-2))) {
    throw new Error("The API did not confirm the requested change.");
  }
  return { id: undefined };
}
