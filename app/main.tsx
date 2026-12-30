import { Component, type ReactNode, StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Roster } from "./api/contract";
import { createClient } from "./api/client";
import Workspace from "./workspace";
import "./globals.css";

class WorkspaceBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error({ event: "workspace_render_failed", error: error.name });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="startup card" role="alert">
        <p>Shortlist could not display this workspace. Reload to get the latest saved data.</p>
        <button className="primary" type="button" onClick={() => location.reload()}>Reload</button>
      </main>
    );
  }
}

function App() {
  const [roster, setRoster] = useState<Roster>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        const api = createClient(import.meta.env.VITE_API_ORIGIN);
        const data = await api.roster(request.signal);
        if (!request.signal.aborted) setRoster(data);
      } catch (cause) {
        if (!request.signal.aborted) {
          setError(
            cause instanceof Error && !(cause instanceof TypeError || cause instanceof SyntaxError)
              ? cause.message
              : "Could not load Shortlist. Check that the backend is running and try again.",
          );
        }
      }
    }
    void load();
    return () => request.abort();
  }, [attempt]);

  if (roster) return <Workspace {...roster} />;
  return (
    <main className="startup card">
      <div className="wordmark">Shortlist</div>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button type="button" className="primary" onClick={() => {
            setError("");
            setAttempt((n) => n + 1);
          }}>Retry</button>
        </>
      ) : <p role="status">Loading candidates…</p>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><WorkspaceBoundary><App /></WorkspaceBoundary></StrictMode>);
