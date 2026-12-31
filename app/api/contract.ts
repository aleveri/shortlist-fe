// The backend owns the wire format. Run npm run sync-contract in shortlist-fe.
import { z } from "zod";

const text = z.string().min(1);
const named = z.object({ id: text, name: text });
const person = named.extend({ role: text });
export const rosterSchema = z.object({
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
export const profileSchema = person.extend({
  history: z.object({ page: z.number().int().positive(), pages: z.number().int().positive(), total: z.number().int().nonnegative() }).optional(),
  summary: z.string(), summaryTag: z.string().uuid(),
  applications: z.array(application), openings: z.array(job),
  reservation: z.object({ clientId: text, name: text, applicationIds: z.array(text).min(1) }).nullable(),
});
export const writeResult = z.object({
  action: z.enum(["add", "present", "withdraw", "summary"]),
  applicationId: z.string().uuid().nullable(),
  summaryTag: z.string().uuid().optional(),
});

const actor = z.object({
  recruiterId: z.string().min(1),
});

export const contracts = {
  add: actor.extend({ openingId: z.string().min(1) }).strict(),
  present: actor.extend({ summaryTag: z.string().uuid() }).strict(),
  withdraw: actor.extend({ expectedStatus: z.enum(["draft", "presented"]) }).strict(),
  summary: actor.extend({ summary: z.string().max(4000) }).strict(),
};

export type Roster = z.infer<typeof rosterSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Candidate = Omit<Profile, "reservation" | "openings" | "history">;
export type Application = z.infer<typeof application>;
export type Status = Application["status"];
export type Blocker = z.infer<typeof blocker>;
export type Reservation = NonNullable<Profile["reservation"]>;
export type Job = z.infer<typeof job>;
export type Opening = Pick<Job, "id" | "clientId" | "title" | "status">;
export type Person = z.infer<typeof person>;
export type Recruiter = z.infer<typeof named>;
export type Client = z.infer<typeof named>;
export type WriteResult = z.infer<typeof writeResult>;
export type AddRequest = z.infer<typeof contracts.add>;
export type PresentRequest = z.infer<typeof contracts.present>;
export type WithdrawRequest = z.infer<typeof contracts.withdraw>;
export type SummaryRequest = z.infer<typeof contracts.summary>;
export type ProblemBody = {
  requestId?: string;
  code: string;
  message: string;
  reasons?: Blocker[];
  reservation?: Reservation | null;
};

export const historyPageSize = 20;
