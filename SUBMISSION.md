# Submission: Ziad Rashwan

AI-Native Full Stack Developer Assignment, Ajaia LLC

## Links

- **Live app:** https://sidedoc-64lz.onrender.com (the first visit can take about a minute while the free host wakes up)
- **Walkthrough video:** see `VIDEO_URL.txt`

## Test accounts

No passwords. Pick one on the first screen: Alice (`alice@sidedoc.demo`), Bob (`bob@sidedoc.demo`) or Carol (`carol@sidedoc.demo`). To see both sides of sharing, use a second account in a private window. The README has a two-minute tour.

## What's included

| Item | Where |
|---|---|
| Source code | `backend/`, `frontend/`, `Dockerfile`, `render.yaml` |
| Setup and run instructions | `README.md` |
| Architecture note | `docs/ARCHITECTURE.md` |
| AI workflow note | `docs/AI_WORKFLOW.md` |
| Automated tests | `backend/tests/`, `frontend/src/lib/autosaver.test.ts` |
| Screenshots | `docs/screenshots/` |
| Video link | `VIDEO_URL.txt` |

## Status

**Working end to end:** creating, renaming, editing, autosaving, reopening and deleting documents; rich-text formatting; importing `.txt`, `.md` and `.docx`; sharing with view or edit access; warnings for conflicting edits.

**Partial:** Word import leaves out images and turns tables into plain paragraphs. Sign-in is simulated with demo accounts.

**Not built, on purpose:** live co-editing, comments, version history and export.

**Next, with another 2-4 hours:** version history with restore, real sign-in, export to Markdown and Word, and the two-user browser check in CI.
