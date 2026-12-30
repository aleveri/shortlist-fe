import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { JobRow } from "../app/ui.tsx";
import type { Job, Application } from "../app/api/contract.ts";

const draft: Application = {
  id: "test", status: "draft", actor: null, opening: "job1", changed: "sample", snapshot: null,
};
const open: Job = {
  id: "job1", status: "open", clientId: "c1", title: "Example role", client: "Example client",
  active: null, canAdd: true, addBlockers: [], canPresent: false, presentBlockers: [], canWithdraw: false,
};

function row(fields: Partial<Job>, busy = false) {
  const noop = () => undefined;
  return renderToStaticMarkup(
    <JobRow job={{ ...open, ...fields }} busy={busy} pending="" act={noop} review={noop} edit={noop} />,
  );
}

test("an eligible opening offers one add action, disabled during a write", () => {
  const html = row({});
  assert.equal(html.match(/Add draft/g)?.length, 1);
  assert.doesNotMatch(html, /disabled=/);
  assert.match(row({}, true), /disabled=/);
});

test("a draft with no summary offers an edit action and withdrawal", () => {
  const html = row({
    active: draft, canAdd: false, canWithdraw: true,
    presentBlockers: [{ code: "SUMMARY_REQUIRED", message: "Add a summary.", action: "edit" }],
  });
  assert.match(html, /Add summary/);
  assert.match(html, /Withdraw/);
  assert.doesNotMatch(html, /Add draft|> Present</);
});

test("a reservation points the recruiter to the presentation that must be withdrawn", () => {
  const html = row({
    canAdd: false,
    addBlockers: [{
      code: "RESERVED_FOR_CLIENT", action: "reservation",
      message: "Reserved.", shortMessage: "Release from Example Dental first.",
    }],
  });
  assert.match(html, /Release from Example Dental first/);
  assert.match(html, /View reservation/);
  assert.doesNotMatch(html, /Add draft/);
});

test("closed jobs remain visible with a disabled add action and guidance", () => {
  const html = row({
    status: "closed", canAdd: false,
    addBlockers: [{ code: "OPENING_CLOSED", action: "choose", message: "Closed" }],
  });
  assert.match(html, /Closed/);
  assert.match(html, /Choose an open job/);
  assert.match(html, /disabled=/);
});

test("an existing draft is explained before another add is offered", () => {
  const html = row({
    active: draft, canAdd: false, canPresent: true, canWithdraw: true,
  });
  assert.match(html, /Already added to this opening/);
  assert.match(html, /Present/);
  assert.match(html, /Withdraw/);
  assert.doesNotMatch(html, /Add draft/);
});

test("a withdrawn history row stays in history without actions", () => {
  const html = renderToStaticMarkup(
    <JobRow
      job={{ ...open, canAdd: true }}
      application={{ ...draft, status: "withdrawn" }}
      busy={false}
      pending=""
      act={() => undefined}
      review={() => undefined}
      edit={() => undefined}
    />,
  );
  assert.match(html, /Withdrawn/);
  assert.match(html, /In history/);
  assert.doesNotMatch(html, />Present<|>Withdraw<|>Add draft</);
});
