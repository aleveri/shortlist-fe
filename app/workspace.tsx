import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  Plus,
  RefreshCw,
  X,
  BriefcaseBusiness,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Application, Job, Roster } from "./api/contract";
import type { WriteRequest } from "./api/client";
import { SummaryEditor, type Edit } from "./components/SummaryEditor";
import { CandidateRoster } from "./components/CandidateRoster";
import { apiPath, demoQuery, useCandidateProfile } from "./hooks/useCandidateProfile";
import { Dialog, EmptyHistory, Identity, JobRow, Reservation } from "./ui";
import type { EventAction } from "./ui";

type Modal = Edit | { kind: "withdraw"; job: Job; app: Application } | { kind: "fresh" };
type Notice = { text: string; error?: boolean };
type Pending = WriteRequest & { message: string; id: string };

function savedRecruiter() {
  try {
    return sessionStorage.getItem("shortlist.actor") ?? "";
  } catch {
    return "";
  }
}

export default function Workspace({ candidates, recruiters }: Roster) {
  const [selection, setSelection] = useState(savedRecruiter);
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<Modal>();
  const [historyTab, setHistoryTab] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [pending, setPending] = useState("");
  const [retry, setRetry] = useState<Pending>();
  const [copied, setCopied] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  function clearFailure() {
    setNotice(undefined);
    setRetry(undefined);
  }
  const resetView = useCallback(() => {
    setHistoryTab(false);
    setDialog(undefined);
    clearFailure();
  }, []);
  const initialId = candidates[0].id;
  const { api, route, routeRef, profile, readError, navigate, refresh, cancelRead, busyRef } =
    useCandidateProfile(initialId, resetView);
  const busy = Boolean(pending);
  const recruiter = recruiters.find((r) => r.id === selection) ?? recruiters[0];
  const actor = recruiter.id;
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(undefined), 3800);
    return () => clearTimeout(timer);
  }, [notice]);

  function closeDialog() {
    setDialog(undefined);
    setNotice(undefined);
    setRetry(undefined);
    requestAnimationFrame(() => returnFocus.current?.focus());
  }

  function openEditor() {
    if (!profile) return;
    returnFocus.current = document.activeElement as HTMLElement;
    clearFailure();
    setDialog({ kind: "edit", text: profile.summary, tag: profile.summaryTag });
  }

  async function submit(op: Pending) {
    if (busyRef.current) return;
    busyRef.current = true;
    const at = routeRef.current;
    cancelRead();
    setPending(op.id);
    setNotice(undefined);
    setRetry(undefined);
    try {
      const result = await api.write(op);
      if (at !== routeRef.current) return;
      if (!result.ok) {
        if (!op.tag) setDialog(undefined);
        setNotice({ error: true, text: result.message || "Please refresh and try again." });
      } else {
        setDialog(undefined);
        if (op.path === "/api/demos" && result.id) {
          setSearch("");
          navigate({ id: initialId, demo: result.id });
          setNotice({ text: op.message });
          return;
        }
        setNotice({ text: op.message });
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel("shortlist.refresh");
          channel.postMessage(JSON.stringify(at));
          channel.close();
        }
      }
      await refresh(at);
      if (op.tag && result.ok)
        requestAnimationFrame(() => {
          const target = returnFocus.current;
          if (target?.isConnected) target.focus();
          else tabs.current?.querySelector<HTMLButtonElement>(".actions .primary")?.focus();
        });
    } catch {
      if (at !== routeRef.current) return;
      setNotice({
        text: "Could not confirm the change. Check the profile or retry the same request.",
        error: true,
      });
      if (op.path !== "/api/demos") setRetry(op);
      await refresh(at);
    } finally {
      busyRef.current = false;
      setPending("");
    }
  }

  function act(action: EventAction, job: Job, app?: Application, confirmed = false) {
    if (!profile) return;
    if (action === "withdraw" && app?.status === "presented" && !confirmed) {
      returnFocus.current = document.activeElement as HTMLElement;
      clearFailure();
      setDialog({ kind: "withdraw", job, app });
      return;
    }
    const body =
      action === "add"
        ? { openingId: job.id }
        : action === "present"
          ? { summaryTag: profile.summaryTag }
          : { expectedStatus: app!.status };
    const at = routeRef.current;
    const path =
      apiPath(at) + "/applications" + (app ? `/${app.id}/${action}` : "") + demoQuery(at);
    const message =
      action === "add"
        ? `Draft added for ${job.title}.`
        : action === "present"
          ? `Presented to ${job.client}.`
          : `Withdrawn from ${job.title}.`;
    void submit({
      path,
      body: { ...body, recruiterId: actor },
      key: crypto.randomUUID(),
      message,
      id: app?.id ?? job.id,
    });
  }

  function review() {
    setHistoryTab(true);
    requestAnimationFrame(() => {
      const row = tabs.current?.querySelector<HTMLElement>('[data-state="presented"]');
      row?.scrollIntoView({ block: "nearest" });
      row?.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setNotice({ error: true, text: "Copy the address from your browser to share this demo." });
    }
  }

  const alert = notice && (
    <div className={`notice ${notice.error ? "error" : ""}`} role={notice.error ? "alert" : "status"}>
      {notice.error ? <CircleAlert size={19} /> : <CircleCheck size={19} />}
      <span>{notice.text}</span>
      {retry && (
        <button type="button" className="text-button" disabled={busy} onClick={() => submit(retry)}>
          Retry
        </button>
      )}
      <button
        type="button"
        className="icon"
        aria-label="Dismiss"
        onClick={() => {
          setNotice(undefined);
          setRetry(undefined);
        }}
      >
        <X size={17} />
      </button>
    </div>
  );

  const rows =
    profile &&
    (historyTab
      ? profile.applications.flatMap((app) => {
          const job = profile.openings.find((opening) => opening.id === app.opening);
          return job ? [{ job, app }] : [];
        })
      : profile.openings.map((job) => ({ job, app: undefined })));

  return (
    <>
      <header className="topbar">
        <div className="bar-inner">
          <div className="wordmark">
            Shortlist
          </div>
          <div className="tools">
            <button
              type="button"
              className="utility"
              aria-label="Copy demo link"
              title="Copy demo link"
              onClick={copyLink}
            >
              {copied ? <Check size={17} /> : <Copy size={17} />}
              <span>{copied ? "Copied" : "Copy link"}</span>
            </button>
            <button
              type="button"
              className="utility"
              aria-label="Fresh demo"
              title="Fresh demo"
              disabled={busy}
              onClick={() => {
                returnFocus.current = document.activeElement as HTMLElement;
                clearFailure();
                setDialog({ kind: "fresh" });
              }}
            >
              <RefreshCw size={16} />
              <span>Fresh demo</span>
            </button>
            <div className="divider" />
            <label className="recruiter">
              <span className={`actor ${actor}`}>{recruiter.name[0]}</span>
              <span>
                <small>Recruiter</small>
                <strong>{recruiter.name}</strong>
              </span>
              <ChevronDown size={16} />
              <select
                aria-label="Recruiter"
                disabled={busy}
                value={actor}
                onChange={(e) => {
                  clearFailure();
                  setSelection(e.target.value);
                  try {
                    sessionStorage.setItem("shortlist.actor", e.target.value);
                  } catch {
                    // Keep the selection for this page even if tab storage is unavailable.
                  }
                }}
              >
                {recruiters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>
      <main className="layout">
        <CandidateRoster candidates={candidates} search={search} setSearch={setSearch}
          selected={route.id} busy={busy} choose={(id) => {
            if (id !== route.id) navigate({ ...route, id });
            else void refresh(route);
          }} />
        <div id="detail" className="detail">
          {readError && (
            <div className="read-error" role="alert">
              {readError}
              <button type="button" className="text-button" onClick={() => refresh(route)}>
                Retry
              </button>
            </div>
          )}
          {!profile && !readError && (
            <div className="card loading" role="status">
              Loading profile…
            </div>
          )}
          {profile && (
            <>
              <Identity person={profile} onEdit={openEditor} disabled={busy} />
              <Reservation person={profile} review={review} inHistory={historyTab} />
              <section className="card openings" ref={tabs} aria-label="Jobs and applications">
                <div className="tabs">
                  <button type="button" aria-pressed={!historyTab} onClick={() => setHistoryTab(false)}>
                    <BriefcaseBusiness size={18} /> Job openings{" "}
                    <span className="count">{profile.openings.length}</span>
                  </button>
                  <button type="button" aria-pressed={historyTab} onClick={() => setHistoryTab(true)}>
                    <FileText size={18} /> Applications{" "}
                    <span className="count">{profile.applications.length}</span>
                  </button>
                </div>
                {!rows?.length ? (
                  <EmptyHistory showJobs={() => setHistoryTab(false)} />
                ) : (
                  <>
                    <div className="columns" aria-hidden="true">
                      <span>Opening</span>
                      <span>{historyTab ? "Status" : "Eligibility"}</span>
                      <span>Actions</span>
                    </div>
                    <ul>
                      {rows.map(({ job, app }) => (
                        <JobRow
                          key={app?.id ?? job.id}
                          job={job}
                          application={app}
                          actor={recruiters.find((r) => r.id === app?.actor)?.name}
                          pending={pending}
                          busy={busy || Boolean(readError)}
                          act={act}
                          edit={openEditor}
                          review={review}
                        />
                      ))}
                    </ul>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      {!dialog && alert}
      {dialog && (
        <Dialog
          title={
            dialog.kind === "fresh"
              ? "Start a fresh demo?"
              : dialog.kind === "edit"
                ? "Edit summary"
                : "Withdraw presentation?"
          }
          busy={busy}
          onClose={closeDialog}
        >
          {dialog.kind === "edit" && profile ? (
            <SummaryEditor profile={profile} dialog={dialog} busy={busy} alert={alert}
              change={(edit) => { setDialog(edit); clearFailure(); }}
              closeDialog={closeDialog} save={() => submit({
                path: apiPath(route) + "/summary" + demoQuery(route),
                tag: dialog.tag,
                body: { recruiterId: actor, summary: dialog.text },
                key: crypto.randomUUID(),
                id: "summary",
                message: "Summary saved.",
              })} />
          ) : dialog.kind === "withdraw" ? (
            <>
              <p>
                {dialog.job.client} will no longer see {profile?.name} for {dialog.job.title}. Other
                applications will stay unchanged.
              </p>
              {alert}
              <div className="dialog-buttons">
                <button type="button" className="outline" disabled={busy} onClick={closeDialog}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary destructive"
                  disabled={busy}
                  onClick={() => act("withdraw", dialog.job, dialog.app, true)}
                >
                  Withdraw presentation
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                This creates a separate copy of the original six profiles. Anyone using the current link
                can keep working in this demo.
              </p>
              {alert}
              <div className="dialog-buttons">
                <button type="button" className="outline" disabled={busy} onClick={closeDialog}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    submit({
                      path: "/api/demos",
                      body: {},
                      key: crypto.randomUUID(),
                      id: "fresh",
                      message: "Fresh demo ready. Copy its link to work together.",
                    })
                  }
                >
                  <Plus size={16} /> Start fresh demo
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
