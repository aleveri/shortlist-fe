import { useState } from "react";
import type { Profile, Recruiter, WriteResult } from "../api/contract";
import type { WriteRequest } from "../api/client";
import type { useCandidateProfile } from "./useCandidateProfile";

export type Pending = WriteRequest & { message: string; id: string };
export type Notice = { text: string; error?: boolean };

export function confirmation(result: WriteResult, profile: Profile | undefined, recruiters: Recruiter[], success: string) {
  if (!profile) return "Change confirmed. Refresh to check the current status.";
  if (result.action === "summary") {
    if (!result.summaryTag) return "Save confirmed. Review the latest summary.";
    return result.summaryTag === profile.summaryTag ? success :
      "Your summary was saved. A newer version is now on the profile.";
  }
  const app = profile.applications.find(item => item.id === result.applicationId);
  if (!app) return "Change confirmed. Check the application history for the latest status.";
  const expected = { add: "draft", present: "presented", withdraw: "withdrawn" } as const;
  if (app.status === expected[result.action]) return success;
  const name = recruiters.find(r => r.id === app.actor)?.name;
  return "Your request succeeded. The application was later " + app.status + (name ? " by " + name : "") + ".";
}

export function useCandidateMutations({ view, recruiters, notify, close, saved, fresh, setRetry }: {
  view: ReturnType<typeof useCandidateProfile>;
  recruiters: Recruiter[];
  notify: (notice?: Notice) => void;
  close: () => void;
  saved: () => void;
  fresh: (id: string) => void;
  setRetry: (op?: Pending) => void;
}) {
  const [pending, setPending] = useState("");
  const { api, routeRef, refresh, cancelRead, busyRef } = view;

  async function submit(op: Pending) {
    if (busyRef.current) return;
    busyRef.current = true;
    const at = routeRef.current;
    cancelRead();
    setPending(op.id);
    notify();
    setRetry(undefined);
    try {
      const result = await api.write(op);
      if (at !== routeRef.current) return;
      if (!result.ok) {
        if (!op.tag) close();
        notify({ error: true, text: result.message });
        await refresh(at);
        return;
      }
      close();
      if ("id" in result && result.id) {
        fresh(result.id);
        notify({ text: op.message });
        return;
      }
      if (!("action" in result)) throw new Error("Missing confirmation.");
      if (op.tag) saved();
      try {
        const channel = new BroadcastChannel("shortlist.refresh");
        channel.postMessage(JSON.stringify(at));
        channel.close();
      } catch { /* Polling also synchronizes independent browsers. */ }
      const latest = await refresh(at, 1);
      if (at !== routeRef.current) return;
      notify({ text: confirmation(result, latest, recruiters, op.message) });
    } catch {
      if (at !== routeRef.current) return;
      const demo = op.path === "/api/demos";
      notify({ error: true, text: demo ? "Could not confirm demo creation. Check your connection before starting another demo." :
        "Could not confirm the change. Check the profile or retry the same request." });
      if (!demo) setRetry(op);
      await refresh(at);
    } finally {
      busyRef.current = false;
      setPending("");
    }
  }

  return { submit, pending };
}
