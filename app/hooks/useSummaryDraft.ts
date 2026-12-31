import { useEffect } from "react";
import { z } from "zod";
import type { Edit } from "../components/SummaryEditor";
import type { Profile } from "../api/contract";

const schema = z.object({ tag: z.string().uuid(), text: z.string().max(4000) });
const memory = new Map<string, string>();

export function useSummaryDraft(demo: string, id: string, actor: string, edit?: Edit) {
  const key = "shortlist.draft." + JSON.stringify([demo, id, actor]);

  function remove() {
    memory.delete(key);
    try { sessionStorage.removeItem(key); } catch { /* Tab storage is optional. */ }
  }

  function open(profile: Profile): Edit {
    let raw = memory.get(key);
    try { raw ??= sessionStorage.getItem(key) ?? undefined; } catch { /* Use memory. */ }
    if (raw) {
      try {
        const draft = schema.parse(JSON.parse(raw));
        if (draft.text !== profile.summary) return { kind: "edit", ...draft, restored: true, dirty: true };
      } catch { /* Discard an unreadable entry. */ }
      remove();
    }
    return { kind: "edit", text: profile.summary, tag: profile.summaryTag };
  }

  function update(next: Edit, profile: Profile): Edit {
    const dirty = next.text !== profile.summary;
    if (!dirty) remove();
    else {
      const raw = JSON.stringify({ text: next.text, tag: next.tag });
      memory.set(key, raw);
      try { sessionStorage.setItem(key, raw); } catch { /* Keep the in-memory copy. */ }
    }
    return { ...next, dirty };
  }

  useEffect(() => {
    if (!edit?.dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edit?.dirty]);

  return { open, update, remove };
}
