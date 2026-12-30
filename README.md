# Shortlist frontend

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
| `npm test` | Test the HTTP client and render job rows without a running backend |
| `npm run lint` | Check the TypeScript and React code |
| `npm run typecheck` | Check types |
| `npm run build` | Produce static assets in `dist/` |
| `npm run preview` | Serve the built assets on port 4173 with the local proxy |

In production, either route `/api/*` to the API on the same origin or set `VITE_API_ORIGIN=https://api.example.com` **before building**. Use the API origin only, without `/api`. For a separate API domain, add the frontend's exact origin to the Worker's `FRONTEND_ORIGINS`. Serve the contents of `dist/` at the root of your HTTPS site. Vite exposes client-side variables to anyone who loads the site. Keep secrets out of them.

## Review the workflow

The profile offers **Add draft** in one click. Each row explains what the recruiter can do. The API decides whether adding, presenting and withdrawing are permitted. The editor preserves a local draft when another recruiter saves first. Writes include a request key so a retry can be recognized after a lost response.

For the concurrency exercise, choose Peter Vale and copy the demo link to a second tab. Use different recruiters and present the two drafts at the same time. One presentation succeeds and the other draft remains. Run `npm run case8` in the backend for a deterministic version. With both servers running, the backend command `npm run case8:live -- http://localhost:5173` tests the local proxy. To restore the default workspace, stop the API and run `npm run reset` in the backend folder.

## Code map

| File | Responsibility |
| --- | --- |
| `app/main.tsx` | Load the roster, handle initial errors and mount React |
| `app/workspace.tsx` | Profiles, navigation, mutations and conflict recovery |
| `app/ui.tsx` | Job rows, reservation guidance and dialogs |
| `app/api/client.ts` | HTTP transport and request headers |
| `app/api/contract.ts` | Type-only snapshot of the backend's `contracts/api.ts` |
| `docs/walkthrough.md` | English walkthrough script |

The contract snapshot allows independent builds. When response fields change, update the backend contract first and copy the new version here. Keep changes backward compatible until both versions are deployed.

## How I used AI

OpenAI Codex helped implement the interface and tests. An early version repeated release instructions in several places. The profile now gives the full explanation once, with a link from each affected row.

During the split, the initial page stopped importing the server fixture. Candidate and recruiter records now enter through the API. This keeps server data and policy code out of the frontend bundle.

## Another way

A recruiter could collect candidates in a client-specific queue while reading profiles. The queue could show missing summaries and reservations, let the recruiter select openings, and submit only the drafts they approve. Each candidate would be checked again when submitted.

## Next steps

Add automated browser tests for keyboard navigation, small screens and multi-tab recovery. For a larger roster, move search and pagination to the server.

DM Sans is bundled under the SIL Open Font License in `public/fonts/OFL.txt`.
