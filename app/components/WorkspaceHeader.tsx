import { Check, ChevronDown, Copy, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { Recruiter } from "../api/contract";

export function WorkspaceHeader({ recruiter, recruiters, busy, select, fresh }: {
  recruiter: Recruiter;
  recruiters: Recruiter[];
  busy: boolean;
  select: (id: string) => void;
  fresh: () => void;
}) {
  const actor = recruiter.id;
  const [feedback, setFeedback] = useState<"copied" | "failed">();
  const copied = feedback === "copied";
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), 2400);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setFeedback("copied");
    } catch {
      setFeedback("failed");
    }
  }

  return (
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
          {feedback === "failed" && (
            <span role="alert" className="notice error">Copy the address from your browser to share this demo.</span>
          )}
          <button
            type="button"
            className="utility"
            aria-label="Fresh demo"
            title="Fresh demo"
            disabled={busy}
            onClick={fresh}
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
                select(e.target.value);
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
  );
}
