# Shortlist frontend

[Open the live demo](https://shortlist-aleveri.pages.dev/)

Choose **Fresh demo** to start each case with the original sample data. No sign-in is required. Use fictional information only.

The [Shortlist API](https://github.com/aleveri/shortlist-be) supplies the data for this interface.

A React and TypeScript application for recruiters. Vite builds a static site. The backend supplies the roster, profile data and eligibility decisions through HTTP.

## Local setup

Install Node.js 24 and start the separate `shortlist-be` project with `npm ci` and `npm run local`. Open a terminal in this folder and run these commands.

    npm ci
    npm run dev

Open [localhost:5173](http://localhost:5173). No account or API key is needed. If the backend starts later, use **Retry**. Select Dana or Omar in the recruiter menu. Only use fictional information. Click **Fresh demo** for an isolated sample. Share that particular link with another browser tab to work on the same data.

## Configuration

Development and preview proxy `/api` to `http://127.0.0.1:8787`. To override the target, copy `.env.example` to `.env.local` and change `API_PROXY_TARGET`. Restart Vite after editing the file.

| Command | Purpose |
| --- | --- |
| `npm test` | Test the HTTP client, response validation and job rows without a running backend |
| `npm run test:e2e` | Run the built app in Chromium, Firefox and WebKit |
| `npm run verify` | Lint, type-check, run unit tests, check the contract and run the browser suite |
| `npm run check-contract` | Fail if `app/api/contract.ts` differs from the backend contract |
| `npm run sync-contract` | Copy `../shortlist-be/contracts/api.ts` into the frontend |
| `npm run lint` | Check the TypeScript and React code |
| `npm run typecheck` | Check types |
| `npm run build` | Produce static assets in `dist/` |
| `npm run preview` | Serve the built assets on port 4173 with the local proxy |

In production, either route `/api/*` to the API on the same origin or set `VITE_API_ORIGIN=https://api.example.com` **before building**. Use the API origin only, without `/api`. For a separate API domain, add the frontend's exact origin to the Worker's `FRONTEND_ORIGINS`. Serve the contents of `dist/` at the root of your HTTPS site. Vite exposes client-side variables to anyone who loads the site. Keep secrets out of them.

## Browser tests and CI

Install dependencies with npm ci in both folders. The default backend path is ../shortlist-be. Set SHORTLIST_BE to an absolute path for another checkout. From this folder run the following commands.

    npx playwright install chromium firefox webkit
    npm run check-contract
    npm run test:e2e

Playwright builds the production bundle and starts Vite preview on port 5189 and a disposable D1 test server on port 8799. Leave these ports free. The suite covers all eight assessment scenarios, concurrency, recovery after malformed responses, keyboard focus, clipboard sharing and viewport widths from 320 to 1280 pixels.

`npm test` runs the unit checks. `npm run verify` also runs the contract check and the browser suite. GitHub Actions verifies each repository independently. The frontend integration job checks out the backend main branch for contract and browser tests. Merge compatible backend changes first so the contract snapshot stays aligned.

## Review the workflow

The profile offers **Add draft** in one click. Each row explains what the recruiter can do. The API decides whether adding, presenting and withdrawing are permitted. The editor preserves a local draft when another recruiter saves first. Requests time out after 12 seconds. The editor stays open if the API cannot confirm a save. Retry resends the original request key and body. Editing the draft or accepting a newer base version invalidates that retry. Save then creates a new request key. Reload and reconcile changes before repeating a request older than 24 hours.

For the concurrency exercise, choose Peter Vale and copy the demo link to a second tab. Use different recruiters and present the two drafts at the same time. One presentation succeeds and the other draft remains. Run `npm run case8` in the backend for a deterministic version. With both servers running, the backend command `npm run case8:live -- http://localhost:5173` tests the local proxy. To restore the default workspace, run `npm run reset` in the backend folder.

## Recovery and collaboration

Edits are stored in this tab by recruiter, demo and candidate. Reopen the editor to restore unsaved work after navigation or reload. Cancel asks before discarding a modified draft. If session storage is unavailable, recovery lasts only while this page is open. A restored edit keeps its original version so it cannot silently replace a newer save.

Visible profiles check for updates every 15 seconds. The client keeps one validated profile in memory and reuses it on HTTP 304 only for the same candidate, demo and history page. A failed refresh disables new profile actions until a successful read. Repeated failures increase that interval up to two minutes. Focus, reconnect and same-origin tab notifications trigger additional reads. The editor preserves local input during refresh. A successful retry is checked against the latest profile so an earlier draft that another recruiter withdrew is reported accurately.

The Applications tab shows every active application plus 20 withdrawals per page. The backend protects recently used demo links for at least 24 hours. Select Fresh demo to replace an expired link. The default workspace never expires.

To run the deterministic concurrency case or reset the default local data, use `npm run case8` or `npm run reset` in the backend checkout. Reset works while the local API is running.

## Code map

| File | Responsibility |
| --- | --- |
| `app/main.tsx` | Load the roster, handle initial errors and mount React |
| `app/workspace.tsx` | Profiles, navigation, mutations and conflict recovery |
| `app/hooks/useSummaryDraft.ts` | Recover drafts and protect unsaved edits |
| `app/hooks/useCandidateMutations.ts` | Reconcile operation receipts with current state |
| `app/hooks/useCandidateProfile.ts` | Route state, profile reads and cross-tab refresh |
| `app/components/` | Candidate search and summary editing, including the conflict comparison |
| `app/ui.tsx` | Job rows, reservation guidance and dialogs |
| `app/api/client.ts` | HTTP transport, timeouts and request headers |
| `app/api/schemas.ts` | Runtime checks for roster, profile and write responses |
| `app/api/contract.ts` | Shared schemas and inferred types from the backend's `contracts/api.ts` |
| `e2e/assessment.spec.ts` | Browser coverage for the assessment cases |
| `docs/walkthrough.md` | English walkthrough script |

The contract snapshot allows independent builds. When response fields change, update the backend contract first and run `npm run sync-contract`. Keep changes backward compatible until both versions are deployed.

## How I used AI

OpenAI Codex helped implement the interface and tests. An early version repeated release instructions in several places. The profile now gives the full explanation once, with a link from each affected row.

Cursor with Grok was used later for review, response validation, draft recovery, retry reconciliation and browser coverage. During the split, the initial page stopped importing the server fixture. Candidate and recruiter records now enter through the API. This keeps server data and policy code out of the frontend bundle.

A first browser assertion looked for the word Withdraw and also matched Withdrawn history rows. The test now asks for the Withdraw button by exact name.

## Another way

A recruiter could collect candidates in a client-specific queue while reading profiles. The queue could show missing summaries and reservations, let the recruiter select openings, and submit only the drafts they approve. Each candidate would be checked again when submitted.

## Next steps

For a larger roster, move candidate search to the server. Withdrawn application history is already paged.

DM Sans is bundled under the SIL Open Font License in `public/fonts/OFL.txt`.
