# Architecture note

## Shape

```
Browser: React + TipTap  --JSON-->  FastAPI  -->  Postgres (live) or SQLite (local)
                                    also serves the built frontend
```

One container serves both the API and the frontend. That gives one URL, one deployment and no cross-origin setup.

There are three tables: `users`, `documents` and `shares`. A share links one document to one user with a role, `viewer` or `editor`. Ownership is a column on the document, so a document always has exactly one owner.

## What I prioritized

**1. Never lose someone's writing.** This is what makes an editor trustworthy, so it got the most depth.

- Edits save 0.7 seconds after typing stops. Only one save runs at a time.
- If the connection drops, edits stay in memory and are retried.
- Each document has a version number, and a save must name the version it started from. If someone else saved first, the server answers `409` and the editor offers two choices: keep your version as a copy, or load theirs. The check and the write are a single SQL statement, so two simultaneous saves can't both pass.

**2. Access rules on the server.** Every document route goes through one function, `load_document`, which names the role it needs. Hiding a button in the interface is only a convenience. People without access get `404` rather than `403`, so the API doesn't reveal which documents exist.

**3. Safe content.** Shared HTML could run a script in someone else's browser. Every save and import passes through one allow-list containing only the formatting the editor can produce.

**4. Easy to review.** Demo accounts open in one click and sample documents are already shared.

## Decisions

| Decision | Alternative | Why |
|---|---|---|
| Warn on conflicting edits | Live co-editing (CRDT) | Live co-editing would have used most of the timebox. Detecting conflicts still prevents silent data loss. |
| Store clean HTML | Store editor JSON | Imports, clean-up and future export all work with HTML. The cost is depending on the editor to parse it back faithfully. |
| Demo accounts | Real sign-up | Passwords add work without showing anything about documents or sharing. |
| FastAPI + React | Next.js | Python has good Word and Markdown import libraries, and it's the backend stack I know best. |
| Render + Neon | Hugging Face Spaces | Docker Spaces now need a paid plan. Render's free disk is wiped on restart, so data lives in Neon. |

## Left out on purpose

Live cursors, comments, version history, folders, search, images and tables.

## Known limits

- Anyone with the link can use the demo accounts.
- Other people's edits appear when you return to the tab, not while you watch.
- Tables are created at startup. Changing the schema later would need a migration tool such as Alembic.
- A save sends the whole document, which is fine up to the 1 million character limit but wasteful for very long documents.

## With another 2-4 hours

1. Version history, built on the existing version number, with restore. It would also make a conflict easier to resolve.
2. Real sign-in, replacing the demo accounts.
3. Export to Markdown and Word.
4. The two-user browser check as an automated test in CI.
