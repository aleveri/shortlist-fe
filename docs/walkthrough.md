# Shortlist walkthrough

Use a fresh demo. Keep the same URL in two tabs for the final step. The following notes are an optional script for a short personal recording.

## Find a candidate and add a draft

The original workflow took about ten clicks. Here, the recruiter can search for Lucia and add a draft to Customer Support Agent in one click from her profile. The row changes immediately and the application appears in her history.

## Resolve a blocker

Tomas is already presented to Example Dental. Office Assistant is still available because it belongs to the same client. Sales Representative belongs to Example Roofing. The profile tells me exactly which presentation to withdraw before I can create that draft. Once I confirm the withdrawal, Sales Representative becomes available.

Naledi has no summary. I can still draft her application and follow the link to edit her summary. Saving the summary enables Present. It does not send anything to a client by itself.

## Explain the concurrency decision

Peter has two drafts for different clients. Dana and Omar can both see a valid action before either one clicks. I chose to guard each write with a revision on the candidate, because the recruiters are editing two different application records. Only the first write can advance the revision they both read. The other request reloads Peter's profile, sees the new reservation and returns a conflict with release instructions. The losing draft stays intact.

The command `npm run case8` forces that overlap, checks the HTTP responses, then queries the persisted records. If both jobs are with the same client, both presentations are valid. A separate test covers that distinction.
