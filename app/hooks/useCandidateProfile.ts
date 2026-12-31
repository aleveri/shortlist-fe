import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Profile } from "../api/contract";
import { createClient } from "../api/client";

type Route = { id: string; demo: string };
function currentRoute(initialId: string): Route {
  const query = new URLSearchParams(location.search);
  return { id: query.get("candidate") || initialId, demo: query.get("demo") || "main" };
}
export const apiPath = (route: Route) => `/api/candidates/${encodeURIComponent(route.id)}`;
export const demoQuery = (route: Route) => "?demo=" + encodeURIComponent(route.demo);

export function useCandidateProfile(initialId: string, resetView: () => void) {
  const api = useMemo(() => createClient(import.meta.env.VITE_API_ORIGIN), []);
  const [route, setRoute] = useState<Route>(() => currentRoute(initialId));
  const [profile, setProfile] = useState<Profile>();
  const [readError, setReadError] = useState("");
  const pendingRead = useRef<AbortController | null>(null);
  const cancelRead = useCallback(() => pendingRead.current?.abort(), []);
  const busyRef = useRef(false);
  const historyPage = useRef(1);
  const failures = useRef(0);
  const routeRef = useRef(route);

  const refresh = useCallback(async (at: Route, page = historyPage.current) => {
    cancelRead();
    const controller = new AbortController();
    pendingRead.current = controller;
    const { signal } = controller;
    try {
      const data = await api.profile(apiPath(at) + demoQuery(at) + "&historyPage=" + page, signal);
      if (signal.aborted) return;
      historyPage.current = page;
      setProfile(data);
      setReadError("");
      failures.current = 0;
      return data;
    } catch (e) {
      if (signal.aborted) return;
      failures.current++;
      setReadError(
          e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "Could not refresh the profile. Check your connection and try again.",
        );
    } finally {
      if (pendingRead.current === controller) pendingRead.current = null;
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
      historyPage.current = 1;
      routeRef.current = to;
      setRoute(to);
      setProfile(undefined);
      resetView();
      setReadError("");
      void refresh(to);
    },
    [refresh, resetView],
  );

  useEffect(() => {
    const pop = () => navigate(currentRoute(initialId), false);
    pop();
    const sync = () => {
      if (!busyRef.current && document.visibilityState === "visible") void refresh(routeRef.current);
    };
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (!pendingRead.current && !busyRef.current && document.visibilityState === "visible" && navigator.onLine) {
        await refresh(routeRef.current);
      }
      if (!stopped) timer = setTimeout(poll, 15000 * 2 ** Math.min(3, failures.current));
    };
    let stopped = false;
    timer = setTimeout(poll, 15000);
    window.addEventListener("online", sync);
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
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("popstate", pop);
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
      channel?.close();
    };
  }, [cancelRead, initialId, navigate, refresh]);

  return { api, route, routeRef, profile, readError, navigate, refresh, cancelRead, busyRef };
}
