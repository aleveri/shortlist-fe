import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  Plus,
  RefreshCw,
  Search,
  X,
  BriefcaseBusiness,
  CircleCheck,
  CircleAlert,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import type { Application, Job, Profile, Roster } from "./api/contract";
import { createClient, type WriteRequest } from "./api/client";
import { Avatar, Dialog, EmptyHistory, Identity, JobRow, Reservation } from "./ui";
import type { EventAction } from "./ui";

type Route = { id: string; demo: string };
type Edit = { kind: "edit"; text: string; tag: string };
type Modal = Edit | { kind: "withdraw"; job: Job; app: Application } | { kind: "fresh" };
type Notice = { text: string; error?: boolean };
type Pending = WriteRequest & { message: string; id: string };

function currentRoute(initialId: string): Route {
  const query = new URLSearchParams(location.search);
  return { id: query.get("candidate") || initialId, demo: query.get("demo") || "main" };
}
const apiPath = (route: Route) => `/api/candidates/${encodeURIComponent(route.id)}`;
const demoQuery = (route: Route) => "?demo=" + encodeURIComponent(route.demo);

function savedRecruiter() {
  try {
    return sessionStorage.getItem("shortlist.actor") ?? "";
  } catch {
    return "";
  }
}

export default function Workspace({ candidates, recruiters }: Roster) {
  const api = useMemo(() => createClient(import.meta.env.VITE_API_ORIGIN), []);
  const initialId = candidates[0].id;
  const [route, setRoute] = useState<Route>(() => currentRoute(initialId));
  const [selection, setSelection] = useState(savedRecruiter);
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState<Profile>();
  const [dialog, setDialog] = useState<Modal>();
  const [historyTab, setHistoryTab] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [readError, setReadError] = useState("");
  const [pending, setPending] = useState("");
  const [retry, setRetry] = useState<Pending>();
  const [copied, setCopied] = useState(false);
  const pendingRead = useRef<AbortController | null>(null);
  const cancelRead = useCallback(() => pendingRead.current?.abort(), []);
  const busyRef = useRef(false);
  const routeRef = useRef(route);
  const tabs = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const busy = Boolean(pending);
  const recruiter = recruiters.find((r) => r.id === selection) ?? recruiters[0];
  const actor = recruiter.id;
  const filtered = candidates.filter((p) =>
    [p.name, p.role].some((v) => v.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const refresh = useCallback(async (at: Route) => {
    cancelRead();
    const controller = new AbortController();
    pendingRead.current = controller;
    const { signal } = controller;
    try {
      const data = await api.profile(apiPath(at) + demoQuery(at), signal);
      if (signal.aborted) return;
      setProfile(data);
      setReadError("");
    } catch (e) {
      if (!signal.aborted)
        setReadError(
          e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "Could not refresh the profile. Check your connection and try again.",
        );
    }
  }, [api, cancelRead]);

  const navigate = useCallback(
    (to: Route, push = true) => {
      if (push) {
        const url = new URL(location.href);
        url.searchParams.set("candidate", to.id);
        if (to.demo !== "main") url.searchParams.set("demo", to.demo);
        else url.searchParams.delete("demo");
        window.history.pushState(null, "", url);
      }
      routeRef.current = to;
      setRoute(to);
      setProfile(undefined);
      setHistoryTab(false);
      setNotice(undefined);
      setRetry(undefined);
      setDialog(undefined);
      setReadError("");
      void refresh(to);
    },
    [refresh],
  );

  useEffect(() => {
    const pop = () => navigate(currentRoute(initialId), false);
    pop();
    const sync = () => {
      if (!busyRef.current && document.visibilityState === "visible") void refresh(routeRef.current);
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    const channel =
      typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("shortlist.refresh") : null;
    if (channel)
      channel.onmessage = (e) => {
        if (e.data === JSON.stringify(routeRef.current)) sync();
      };
    return () => {
      cancelRead();
      window.removeEventListener("popstate", pop);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
      channel?.close();
    };
  }, [cancelRead, initialId, navigate, refresh]);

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
    setNotice(undefined);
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
      const response = await api.write(op);
      const result = (await response.json().catch(() => ({}))) as { message?: string; id?: string };
      if (at !== routeRef.current) return;
      if (response.status >= 500) throw Error("Write not confirmed.");
      if (!response.ok) {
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
      if (op.tag && response.ok)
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
      setNotice(undefined);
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
        <button type="button" className="text-button" onClick={() => submit(retry)}>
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
                setNotice(undefined);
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
                value={actor}
                onChange={(e) => {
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
        <aside className="card roster">
          <div className="list-top">
            <h2>
              Candidates <span className="count">{filtered.length}</span>
            </h2>
            <label className="search">
              <Search size={18} />
              <input
                type="search"
                aria-label="Search candidates"
                placeholder="Search candidates"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="icon" aria-label="Clear search" onClick={() => setSearch("")}>
                  <X size={16} />
                </button>
              )}
            </label>
          </div>
          <nav aria-label="Candidates">
            {filtered.map((p) => (
              <button
                type="button"
                key={p.id}
                className="person"
                disabled={busy}
                aria-current={p.id === route.id ? "page" : undefined}
                onClick={() => {
                  if (p.id !== route.id) navigate({ ...route, id: p.id });
                  else void refresh(route);
                  if (window.innerWidth <= 760)
                    document.getElementById("detail")?.scrollIntoView({ block: "start" });
                }}
              >
                <Avatar person={p} />
                <span className="person-label">
                  <strong>{p.name}</strong>
                  <small>{p.role}</small>
                </span>
                {route.id === p.id && <ChevronRight size={17} className="current-indicator" />}
              </button>
            ))}
            {!filtered.length && (
              <div className="empty">
                <strong>No candidates found</strong>
                <button type="button" className="text-button" onClick={() => setSearch("")}>
                  Clear search
                </button>
              </div>
            )}
          </nav>
        </aside>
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
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit({
                  path: apiPath(routeRef.current) + "/summary" + demoQuery(routeRef.current),
                  tag: dialog.tag,
                  body: { recruiterId: actor, summary: dialog.text },
                  key: crypto.randomUUID(),
                  id: "summary",
                  message: "Summary saved.",
                });
              }}
            >
              <label htmlFor="summary">{profile.name}</label>
              <textarea
                id="summary"
                rows={5}
                value={dialog.text}
                maxLength={4000}
                disabled={busy}
                onChange={(e) => setDialog({ ...dialog, text: e.target.value })}
              />
              <p>Use fictional information only. A summary is required to present a draft.</p>
              {dialog.tag !== profile.summaryTag && (
                <div className="comparison">
                  <strong>Latest saved summary</strong>
                  <p>{profile.summary || "No summary"}</p>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setDialog({ ...dialog, tag: profile.summaryTag });
                      setNotice(undefined);
                    }}
                  >
                    Keep my text for review
                  </button>
                </div>
              )}
              {alert}
              <div className="dialog-buttons">
                <button type="button" className="outline" disabled={busy} onClick={closeDialog}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={busy || dialog.tag !== profile.summaryTag}
                >
                  Save summary
                </button>
              </div>
            </form>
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
