import { type ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FileUp, Plus, Trash2 } from 'lucide-react'
import { Avatar, Modal } from '../components/ui'
import { api, ApiError, type DocSummary, type User } from '../lib/api'
import { colourOf, firstName, ROLE_LABEL, timeAgo } from '../lib/format'

interface Props {
  user: User
  onSignedOut: () => void
}

export function Dashboard({ user, onSignedOut }: Props) {
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [docs, setDocs] = useState<{ owned: DocSummary[]; shared: DocSummary[] } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<'create' | 'import' | 'delete' | null>(null)
  const [deleting, setDeleting] = useState<DocSummary | null>(null)

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onSignedOut()
      else setError((e as Error).message)
    },
    [onSignedOut],
  )

  useEffect(() => {
    const load = () => api.list().then(setDocs, fail)
    load()
    // Picks up documents someone shared while this tab was in the background.
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function run(kind: 'create' | 'import' | 'delete', action: () => Promise<void>) {
    setBusy(kind)
    setError('')
    try {
      await action()
    } catch (e) {
      fail(e)
    }
    setBusy(null)
  }

  const create = () =>
    run('create', async () => void navigate(`/doc/${(await api.create()).id}`))

  function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // So the same file can be picked again.
    if (!file) return
    void run('import', async () => {
      const { document, warnings } = await api.importFile(file)
      navigate(`/doc/${document.id}`, {
        state: { notice: [`Imported ${file.name}.`, ...warnings].join(' ') },
      })
    })
  }

  const remove = (doc: DocSummary) =>
    run('delete', async () => {
      setDeleting(null)
      await api.remove(doc.id)
      setDocs(await api.list())
    })

  return (
    <>
      <header className="app-bar">
        <div className="brand grow">
          <img src="/favicon.svg" alt="" width={26} height={26} /> Sidedoc
        </div>
        <Avatar user={user} />
        <span className="user-name">{user.name}</span>
        <button
          className="button quiet"
          onClick={() => api.signOut().then(onSignedOut, fail)}
        >
          Switch account
        </button>
      </header>
      <main className="dashboard">
        <div className="dashboard-head">
          <h1 className="grow">Documents</h1>
          <input
            ref={fileInput}
            type="file"
            accept=".txt,.md,.docx"
            hidden
            aria-label="File to import"
            onChange={importFile}
          />
          <button
            className="button"
            disabled={busy !== null}
            onClick={() => fileInput.current?.click()}
          >
            <FileUp size={17} /> {busy === 'import' ? 'Importing…' : 'Import file'}
          </button>
          <button className="button primary" disabled={busy !== null} onClick={create}>
            <Plus size={17} /> New document
          </button>
          <p className="hint">Imports .txt, .md and .docx files up to 2 MB.</p>
        </div>
        {error && (
          <p className="banner error" role="alert">
            {error}
          </p>
        )}
        {!docs && !error && <p className="muted">Loading…</p>}
        {docs && (
          <>
            <DocList
              title="My documents"
              docs={docs.owned}
              empty="Nothing here yet. Start a new document or import a file."
              onDelete={setDeleting}
            />
            <DocList
              title="Shared with me"
              docs={docs.shared}
              empty="When someone shares a document with you, it shows up here."
            />
          </>
        )}
      </main>
      {deleting && (
        <Modal title="Delete this document?" onClose={() => setDeleting(null)}>
          <p>
            “{deleting.title}” will be deleted for you
            {deleting.shared_with > 0 && ' and everyone it’s shared with'}. This can't be undone.
          </p>
          <footer>
            <button className="button danger" onClick={() => remove(deleting)}>
              Delete document
            </button>
            <button className="button" onClick={() => setDeleting(null)}>
              Keep it
            </button>
          </footer>
        </Modal>
      )}
    </>
  )
}

interface ListProps {
  title: string
  docs: DocSummary[]
  empty: string
  onDelete?: (doc: DocSummary) => void
}

function DocList({ title, docs, empty, onDelete }: ListProps) {
  return (
    <section aria-label={title}>
      <h2>
        {title} <span className="count">{docs.length}</span>
      </h2>
      {docs.length === 0 && <p className="empty">{empty}</p>}
      <ul className="doc-list">
        {docs.map((doc) => (
          <li key={doc.id} style={{ '--owner': colourOf(doc.owner) } as React.CSSProperties}>
            <Link to={`/doc/${doc.id}`}>
              <span className="doc-title">{doc.title}</span>
              <span className="doc-meta">
                Edited {timeAgo(doc.updated_at)} by {firstName(doc.updated_by)}
              </span>
            </Link>
            {doc.role === 'owner' ? (
              doc.shared_with > 0 && (
                <span className="tag">
                  Shared with {doc.shared_with} {doc.shared_with === 1 ? 'person' : 'people'}
                </span>
              )
            ) : (
              <span className="tag from">
                From {firstName(doc.owner)} · {ROLE_LABEL[doc.role]}
              </span>
            )}
            {onDelete && (
              <button
                className="icon-button"
                aria-label={`Delete ${doc.title}`}
                title="Delete"
                onClick={() => onDelete(doc)}
              >
                <Trash2 size={17} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
