import { ChevronRight, Search, X } from "lucide-react";
import type { Person } from "../api/contract";
import { Avatar } from "../ui";

export function CandidateRoster({ candidates, search, setSearch, selected, busy, choose }: {
  candidates: Person[];
  search: string;
  setSearch: (text: string) => void;
  selected: string;
  busy: boolean;
  choose: (id: string) => void;
}) {
  const filtered = candidates.filter((p) =>
    [p.name, p.role].some((v) => v.toLowerCase().includes(search.trim().toLowerCase())),
  );

  return (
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
            aria-current={p.id === selected ? "page" : undefined}
            onClick={() => {
              choose(p.id);
              if (window.innerWidth <= 760)
                document.getElementById("detail")?.scrollIntoView({ block: "start" });
            }}
          >
            <Avatar person={p} />
            <span className="person-label">
              <strong>{p.name}</strong>
              <small>{p.role}</small>
            </span>
            {selected === p.id && <ChevronRight size={17} className="current-indicator" />}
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
  );
}
