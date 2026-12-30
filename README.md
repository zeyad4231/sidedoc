# Sidedoc

A lightweight shared document editor: write with basic formatting, import files, and share with view or edit access.

**Live app:** https://sidedoc-64lz.onrender.com

The free host sleeps when idle, so the first visit can take about a minute to load.

![The editor](docs/screenshots/5-editor.png)

## Try it in two minutes

There are no passwords. Pick a demo account on the first screen.

| Account | Email | Starts with |
|---|---|---|
| Alice Morgan | `alice@sidedoc.demo` | Owns "Q1 launch plan"; can view Bob's "Interview guide" |
| Bob Tanaka | `bob@sidedoc.demo` | Owns "Interview guide"; can edit Alice's "Q1 launch plan" |
| Carol Reyes | `carol@sidedoc.demo` | An empty account |

1. Sign in as **Alice**, create a document, format some text, and refresh. Everything is still there.
2. Select **Share**, enter `carol@sidedoc.demo`, and choose **Can view**.
3. In a private window, sign in as **Carol**. The document is under **Shared with me** and is read-only.
4. As Alice, switch Carol to **Can edit**. Click back into Carol's window and the toolbar appears.
5. To see the conflict warning, set Alice's browser to offline (F12 > Network > Offline) and type something. As Carol, type something and wait for **Saved**. Put Alice back online: she gets a warning instead of overwriting Carol.

The live demo accounts are shared by everyone who has the link, so don't put anything private in them.

## What it does

- Create, rename, edit, delete and reopen documents, with autosave
- Bold, italic, underline, strikethrough, three heading levels, bulleted and numbered lists, quotes, undo and redo
- Import `.txt`, `.md` and `.docx` files up to 2 MB as new documents. Images are left out, tables become plain paragraphs, and other file types are refused.
- Share by email as **Can view** or **Can edit**, change the role, or remove access
- Separate lists for owned and shared documents

## Run it locally

### With Docker

From the project folder:

```
docker build -t sidedoc .
docker run --rm -p 8000:8000 -v sidedoc-data:/data sidedoc
```

Open http://localhost:8000. Data is kept in SQLite in the `sidedoc-data` volume.

### Without Docker

You need Python 3.13 and Node 22.

**Terminal 1, the API**

```
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

**Terminal 2, the frontend**

```
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. Data is kept in `sidedoc.db` in the project folder; delete that file to start over.

## Tests

```
cd backend && pytest        # API, access rules, conflicts, file import
cd frontend && npm test     # autosave
```

`pytest` uses a temporary SQLite database. To run it on Postgres, set `TEST_DATABASE_URL` to an **empty, throwaway** database, because the tests drop its tables.

## Settings

All are optional when running locally.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string. SQLite is used if it's empty. |
| `SECRET_KEY` | Signs the session cookie. Required in production. |
| `APP_ENV` | `production` makes cookies HTTPS-only. |

## Deployment

`render.yaml` describes one free Render web service built from the `Dockerfile`. The database is a free Neon Postgres project, passed in as `DATABASE_URL`. Tables and demo data are created on first start.

## Project layout

```
backend/app/access.py      who can do what; every document route uses it
backend/app/routes.py      the API
backend/app/content.py     file import and HTML clean-up
backend/app/models.py      users, documents, shares
frontend/src/lib/autosaver.ts         when to save, retry or stop
frontend/src/pages/DocumentPage.tsx   the editor
docs/                      architecture note, AI workflow note, screenshots
```

More detail: [architecture note](docs/ARCHITECTURE.md) and [AI workflow note](docs/AI_WORKFLOW.md).
