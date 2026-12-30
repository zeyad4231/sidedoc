# AI workflow note

## Tools

I used Claude (Opus 5.6) in the Claude desktop app for planning, coding, testing and first drafts of these documents. **Claude wrote the code.** I agreed the scope and technical approach before any code was written, and I handled deployment and review.

## Where it sped things up

- **Scope:** turning the brief into a short feature list with explicit cuts.
- **Routine code:** API routes, request validation, toolbar, dialogs and styling.
- **Tests:** API tests for each access rule and each type of bad upload, plus autosave tests with a simulated clock.
- **Checking:** a scripted browser session with two users signed in at once.

## What was changed or rejected

| First version | Problem | Change |
|---|---|---|
| Host on Hugging Face Spaces | Docker Spaces now need a paid plan | Render + Neon |
| Next.js as one codebase | Not a stack I could confidently defend | FastAPI backend with a small React frontend |
| Reopening a document through the editor's default parser | Double and trailing spaces disappeared; found by comparing a document before and after refresh | Whitespace is now preserved |
| Any outdated save is a conflict | If the reply to a successful save got lost, the retry would warn you about your own edit | A repeat of a save that already went through is accepted |



## How it was verified

**Done with Claude during the build**

- 18 API tests, run on both SQLite and Postgres
- 4 autosave tests
- A scripted two-user session in Chrome: formatting, refresh, sharing, role change, conflict, lost connection, removed access, import and delete
- The Docker image, built and started in production mode
- The same two-user session, repeated on the live site
- Screenshots reviewed at desktop and phone widths

**Done by me**

I followed the README's two-minute tour myself and it worked. The live link timed out on my home network at first, although it loaded from other networks.
