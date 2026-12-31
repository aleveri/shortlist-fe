import { BriefcaseBusiness, FileText } from "lucide-react";
import { useState, type RefObject } from "react";
import type { Application, Job, Profile, Recruiter } from "../api/contract";
import { EmptyHistory, JobRow, Reservation, type EventAction } from "../ui";

export function ApplicationPanel({ profile, recruiters, pending, busy, act, openEditor, tabs, changePage }: {
  profile: Profile;
  recruiters: Recruiter[];
  pending: string;
  busy: boolean;
  act: (action: EventAction, job: Job, app?: Application) => void;
  openEditor: () => void;
  tabs: RefObject<HTMLDivElement | null>;
  changePage: (page: number) => void;
}) {
  const [historyTab, setHistoryTab] = useState(false);
  function review() {
    setHistoryTab(true);
    requestAnimationFrame(() => {
      const row = tabs.current?.querySelector<HTMLElement>('[data-state="presented"]');
      row?.scrollIntoView({ block: "nearest" });
      row?.querySelector("button")?.focus({ preventScroll: true });
    });
  }

  const rows =
    historyTab
      ? profile.applications.flatMap((app) => {
          const job = profile.openings.find((opening) => opening.id === app.opening);
          return job ? [{ job, app }] : [];
        })
      : profile.openings.map((job) => ({ job, app: undefined }));

  return (
    <>
      <Reservation person={profile} review={review} inHistory={historyTab} />
      <section className="card openings" ref={tabs} aria-label="Jobs and applications">
        <div className="tabs">
          <button type="button" aria-pressed={!historyTab} onClick={() => setHistoryTab(false)}>
            <BriefcaseBusiness size={18} /> Job openings{" "}
            <span className="count">{profile.openings.length}</span>
          </button>
          <button type="button" aria-pressed={historyTab} onClick={() => setHistoryTab(true)}>
            <FileText size={18} /> Applications{" "}
            <span className="count">{profile.history?.total ?? profile.applications.length}</span>
          </button>
        </div>
        {!rows.length ? (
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
                  busy={busy}
                  act={act}
                  edit={openEditor}
                  review={review}
                />
              ))}
            </ul>
            {historyTab && profile.history && profile.history.pages > 1 && (
              <nav className="pages" aria-label="Withdrawn application history">
                <button type="button" className="outline" disabled={busy || profile.history.page === 1}
                  onClick={() => changePage((profile.history?.page ?? 1) - 1)}>Newer</button>
                <span>Withdrawn history {profile.history.page} of {profile.history.pages}</span>
                <button type="button" className="outline" disabled={busy || profile.history.page >= profile.history.pages}
                  onClick={() => changePage((profile.history?.page ?? 1) + 1)}>Older</button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}
