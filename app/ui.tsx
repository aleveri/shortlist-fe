import {
  CheckCircle2,
  FileText,
  LockKeyhole,
  Send,
  CircleSlash,
  Plus,
  FilePenLine,
  BriefcaseBusiness,
  Building2,
  ShieldCheck,
  X,
  UserRound,
} from "lucide-react";
import { useEffect, useRef } from "react";
import type { Application, Job, Person, Profile } from "./api/contract";

export type EventAction = "add" | "withdraw" | "present";

export function Avatar({ person, large = false }: { person: Person; large?: boolean }) {
  return (
    <span aria-hidden="true" className={`avatar ${person.id} ${large ? "large" : ""}`}>
      {person.name
        .split(" ")
        .map((n) => n[0])
        .join("")}
    </span>
  );
}

function ClientMark({ client }: { client: string }) {
  return (
    <span className={`client-mark ${client}`} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        {client === "c1" && (
          <g fill="currentColor">
            <path d="M16 13C5-1 0 11 6 17c3 4 3 11 6 11 3 0 1-8 4-8s1 8 4 8c3 0 3-7 6-11 4-5 2-13-4-12-3 0-5 2-8 2l6 4-4 2Z" />
          </g>
        )}
        {client === "c2" && (
          <g stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 17 13-12 13 12M8 19l8-7 8 7v7H8z" />
            <path d="M16 25v-5" />
          </g>
        )}
        {client === "c3" && (
          <g stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 10 16 4l11 6v12l-11 6-11-6zM5 10l11 6 11-6M16 16v12M11 7l11 6" />
          </g>
        )}
      </svg>
    </span>
  );
}

export function Identity({
  person,
  onEdit,
  disabled,
}: {
  person: Profile;
  onEdit: () => void;
  disabled: boolean;
}) {
  return (
    <section className="card identity" aria-label="Candidate profile">
      <div className="who">
        <Avatar person={person} large />
        <div>
          <h1>{person.name}</h1>
          <p className="role">
            <BriefcaseBusiness size={16} /> {person.role}
          </p>
        </div>
      </div>
      <div className="summary">
        <div className="summary-title">
          <h2>Profile summary</h2>
          <button type="button" className="text-button" onClick={onEdit} disabled={disabled}>
            <FilePenLine size={16} /> {person.summary ? "Edit summary" : "Add summary"}
          </button>
        </div>
        <p className={!person.summary ? "muted" : ""}>
          {person.summary || "No summary yet. You can add drafts, but a summary is needed to present."}
        </p>
      </div>
    </section>
  );
}

export function JobRow({
  job,
  application,
  busy,
  pending,
  act,
  edit,
  review,
  actor,
}: {
  job: Job;
  application?: Application;
  busy: boolean;
  pending: string;
  act: (action: EventAction, job: Job, app?: Application) => void;
  edit: () => void;
  review: () => void;
  actor?: string;
}) {
  const app = application ?? job.active ?? undefined;
  const status = app?.status;
  const presented = status === "presented";
  const draft = status === "draft";
  const closed = job.status === "closed";
  const reasons = draft ? job.presentBlockers : app ? [] : job.addBlockers;
  const blocker = reasons.length > 0;
  const reserved = reasons.some(reason => reason.code === "RESERVED_FOR_CLIENT");
  const needsText = reasons.some(reason => reason.code === "SUMMARY_REQUIRED");
  const rowId = app?.id || job.id;
  const tag = !app && closed ? "closed" : reserved && !app ? "reserved" : status || "available";
  const Icon = {
    draft: FileText,
    presented: Send,
    withdrawn: CircleSlash,
    reserved: LockKeyhole,
    closed: LockKeyhole,
    available: CheckCircle2,
  }[tag];

  return (
    <li
      className={`job ${blocker && (draft || (!app && !closed)) ? "tall" : ""}`}
      aria-label={job.title + " at " + job.client}
      data-opening={job.id}
      data-state={tag}
    >
      <div className="job-title">
        <ClientMark client={job.clientId} />
        <div>
          <h3>{job.title}</h3>
          <div className="client-name">{job.client}</div>
          {application && actor && (
            <div className="byline">
              <UserRound size={13} /> Last updated by {actor}
            </div>
          )}
        </div>
      </div>
      <div className="status-area">
        <span className={`badge ${tag}`}>
          <Icon size={15} strokeWidth={2.2} />
          {tag[0].toUpperCase() + tag.slice(1)}
        </span>
        {reasons.map(reason => (
          <p className="reason" key={reason.code}>
            {reason.code === "OPENING_CLOSED" && !app ? "Choose an open job." : reason.shortMessage ?? reason.message}
          </p>
        ))}
        {presented && closed && <p className="reason">Opening closed. You can still withdraw.</p>}
        {draft && !blocker && !application && <p className="reason">Already added to this opening.</p>}
        {presented && !application && !closed && <p className="reason">Withdraw to add again.</p>}
      </div>
      <div className="actions">
        {job.canAdd && !app && (
          <button type="button" className="primary" onClick={() => act("add", job)} disabled={busy}>
            <Plus size={17} /> {pending === rowId ? "Adding…" : "Add draft"}
          </button>
        )}
        {draft && job.canPresent && (
          <button type="button" disabled={busy} className="primary" onClick={() => act("present", job, app)}>
            <Send size={15} /> Present
          </button>
        )}
        {reserved && (
          <button type="button" className="text-button" disabled={busy} onClick={review}>
            View reservation
          </button>
        )}
        {needsText && (
          <button type="button" className="text-button" disabled={busy} onClick={edit}>
            Add summary
          </button>
        )}
        {(presented || draft) && (
          <button
            type="button"
            className={presented ? "outline danger" : "text-button danger"}
            onClick={() => act("withdraw", job, app)}
            disabled={busy}
          >
            Withdraw
          </button>
        )}
        {closed && !app && (
          <button type="button" className="disabled" disabled>
            <Plus size={17} /> Add draft
          </button>
        )}
        {application?.status === "withdrawn" && <span className="muted small">In history</span>}
      </div>
    </li>
  );
}

export function Reservation({
  person,
  review,
  inHistory,
}: {
  person: Profile;
  review: () => void;
  inHistory: boolean;
}) {
  if (!person.reservation) return null;
  const { name, applicationIds } = person.reservation;
  const count = applicationIds.length;
  return (
    <div className="reservation" role="note">
      <ShieldCheck size={20} />
      <p>
        <strong>Reserved for {name}</strong>
        <span>
          Withdraw {count === 1 ? "the presentation" : `all ${count} presentations`} for this client to
          release {person.name.split(" ")[0]}.
        </span>
      </p>
      {!inHistory && (
        <button type="button" className="text-button" onClick={review}>
          Review
        </button>
      )}
    </div>
  );
}

export function EmptyHistory({ showJobs }: { showJobs: () => void }) {
  return (
    <div className="empty">
      <Building2 size={26} />
      <h3>No applications yet</h3>
      <p>Choose an open job to create the first draft.</p>
      <button type="button" className="outline" onClick={showJobs}>
        Browse openings
      </button>
    </div>
  );
}

export function Dialog({
  children,
  title,
  onClose,
  busy,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
  busy: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector("textarea")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="dialog-title">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon" aria-label="Close" disabled={busy} onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
