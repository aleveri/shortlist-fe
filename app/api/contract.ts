// Public HTTP response types, version 1. The backend owns this file.
// Copy it unchanged to the frontend when the API contract changes.
export type Status = "draft" | "presented" | "withdrawn";
export type Application = {
  id: string;
  opening: string;
  status: Status;
  actor: string | null;
  changed: string;
  snapshot: string | null;
};
export type Opening = {
  id: string;
  clientId: string;
  title: string;
  status: "open" | "closed";
};
export type Candidate = {
  id: string;
  name: string;
  role: string;
  summary: string;
  summaryTag: string;
  applications: Application[];
};
export type Blocker = {
  code:
    | "OPENING_CLOSED"
    | "ALREADY_DRAFT"
    | "ALREADY_PRESENTED"
    | "RESERVED_FOR_CLIENT"
    | "SUMMARY_REQUIRED"
    | "APPLICATION_WITHDRAWN";
  message: string;
  shortMessage?: string;
  action: "choose" | "review" | "reservation" | "edit";
};

export type Person = Pick<Candidate, "id" | "name" | "role">;
export type Recruiter = { id: string; name: string };
export type Roster = { candidates: Person[]; recruiters: Recruiter[] };

export type Reservation = {
  clientId: string;
  name: string;
  applicationIds: string[];
};

export type Job = Opening & {
  client: string;
  active: Application | null;
  canAdd: boolean;
  addBlockers: Blocker[];
  canPresent: boolean;
  presentBlockers: Blocker[];
  canWithdraw: boolean;
};

export type Profile = Candidate & {
  reservation: Reservation | null;
  openings: Job[];
};
