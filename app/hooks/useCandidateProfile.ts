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
  const routeRef = useRef(route);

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

  return { api, route, routeRef, profile, readError, navigate, refresh, cancelRead, busyRef };
}
