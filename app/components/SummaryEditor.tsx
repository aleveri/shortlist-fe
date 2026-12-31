import type { Profile } from "../api/contract";

export type Edit = { kind: "edit"; text: string; tag: string; restored?: boolean; dirty?: boolean };

export function SummaryEditor({ dialog, change, save, profile, busy, alert, closeDialog }: {
  dialog: Edit;
  change: (edit: Edit) => void;
  save: () => void;
  profile: Profile;
  busy: boolean;
  alert: React.ReactNode;
  closeDialog: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && dialog.tag === profile.summaryTag) save();
      }}
    >
      {dialog.restored && <p role="status">Unsaved text restored from this tab. Review before saving.</p>}
      <label htmlFor="summary">{profile.name}</label>
      <textarea
        id="summary"
        rows={5}
        aria-describedby="summary-help"
        value={dialog.text}
        maxLength={4000}
        disabled={busy}
        onChange={(e) => change({ ...dialog, text: e.target.value })}
      />
      <p id="summary-help">Use fictional information only. A summary is required to present a draft.</p>
      {dialog.tag !== profile.summaryTag && (
        <div className="comparison">
          <strong>Latest saved summary</strong>
          <p>{profile.summary || "No summary"}</p>
          <button
            type="button"
            className="text-button"
            disabled={busy}
            onClick={() => change({ ...dialog, tag: profile.summaryTag })}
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
  );
}
