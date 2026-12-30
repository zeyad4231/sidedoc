import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { ArrowLeft, Share2, X } from 'lucide-react'
import { ShareDialog } from '../components/ShareDialog'
import { Toolbar } from '../components/Toolbar'
import { Avatar } from '../components/ui'
import { api, ApiError, type Doc, type User } from '../lib/api'
import { Autosaver, type SaveState } from '../lib/autosaver'
import { colourOf, firstName, ROLE_LABEL } from '../lib/format'

interface Props {
  id: string
  user: User
  onSignedOut: () => void
}

/** Loads the document, then hands over to DocumentEditor. */
export function DocumentPage({ id, user, onSignedOut }: Props) {
  const [doc, setDoc] = useState<Doc | null>(null)
  const [error, setError] = useState('')
  // Changing this rebuilds the editor from `doc`, dropping what's on screen.
  const [loads, setLoads] = useState(0)

  const fail = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) onSignedOut()
      else setError((e as Error).message)
    },
    [onSignedOut],
  )

  const show = useCallback((next: Doc) => {
    setDoc(next)
    setLoads((n) => n + 1)
  }, [])

  const reload = useCallback(() => api.get(id).then(show, fail), [id, show, fail])

  useEffect(() => {
    void reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (error) {
    return (
      <main className="page-message">
        <h1>Can't open this document</h1>
        <p>{error}</p>
        <Link className="button" to="/">
          Back to documents
        </Link>
      </main>
    )
  }
  if (!doc) return <p className="page-message">Loading…</p>
  return (
    <DocumentEditor
      key={loads}
      doc={doc}
      user={user}
      onDocChange={setDoc}
      onReplace={show}
      onReload={reload}
      onFail={fail}
    />
  )
}

interface EditorProps {
  doc: Doc
  user: User
  onDocChange: (doc: Doc) => void
  onReplace: (doc: Doc) => void
  onReload: () => void
  onFail: (error: unknown) => void
}

function DocumentEditor({ doc, user, onDocChange, onReplace, onReload, onFail }: EditorProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const canEdit = doc.role !== 'viewer'
  const [title, setTitle] = useState(doc.title)
  const [sharing, setSharing] = useState(false)
  const [notice, setNotice] = useState<string>(location.state?.notice ?? '')
  const [save, setSave] = useState<SaveState>({ kind: 'saved' })
  const [saver] = useState(
    () => new Autosaver(doc.version, (base, patch) => api.save(doc.id, base, patch), setSave),
  )

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: !canEdit, protocols: ['mailto'] },
      }),
      Placeholder.configure({ placeholder: 'Start writing…' }),
    ],
    content: doc.content,
    // Without this, double and trailing spaces disappear when a document is reopened.
    parseOptions: { preserveWhitespace: true },
    editable: canEdit,
    editorProps: {
      attributes: { 'aria-label': 'Document text', role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor }) => saver.change({ content: editor.getHTML() }),
  })

  useEffect(() => {
    document.title = `${title.trim() || 'Untitled document'} · Sidedoc`
    return () => {
      document.title = 'Sidedoc'
    }
  }, [title])

  useEffect(() => {
    // The notice is in the browser history entry. Clear it so a refresh doesn't repeat it.
    if (location.state?.notice) window.history.replaceState({}, '')

    const warnIfUnsaved = (event: BeforeUnloadEvent) => {
      if (saver.dirty) event.preventDefault()
    }
    // Coming back to this tab picks up other people's changes, but never
    // replaces something that hasn't been saved.
    const refresh = async () => {
      if (saver.dirty) return
      try {
        const latest = await api.get(doc.id)
        if (saver.dirty) return
        if (latest.version > saver.version || latest.role !== doc.role) onReplace(latest)
      } catch (e) {
        if (e instanceof ApiError && e.status !== 0) onFail(e)
      }
    }
    window.addEventListener('beforeunload', warnIfUnsaved)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('beforeunload', warnIfUnsaved)
      window.removeEventListener('focus', refresh)
      void saver.flush()
    }
    // One editor instance handles one loaded document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function goBack() {
    await saver.flush()
    if (saver.dirty && !window.confirm('Your latest changes are not saved. Leave anyway?')) return
    navigate('/')
  }

  const copying = useRef(false)
  async function saveAsCopy() {
    if (copying.current) return
    copying.current = true
    try {
      const copy = await api.create({
        title: `${title.trim() || 'Untitled document'} (my copy)`.slice(-200),
        content: editor.getHTML(),
      })
      navigate(`/doc/${copy.id}`, { state: { notice: 'Your version is saved here as a copy.' } })
    } catch (e) {
      setNotice((e as Error).message)
    }
    copying.current = false
  }

  return (
    <div className="editor-page" style={{ '--owner': colourOf(doc.owner) } as React.CSSProperties}>
      <header className="app-bar">
        <button className="icon-button" onClick={goBack} aria-label="Back to documents">
          <ArrowLeft size={20} />
        </button>
        <input
          className="title-input grow"
          aria-label="Document title"
          value={title}
          maxLength={200}
          readOnly={!canEdit}
          onChange={(event) => {
            setTitle(event.target.value)
            saver.change({ title: event.target.value })
          }}
          onBlur={() => !title.trim() && setTitle('Untitled document')}
          onKeyDown={(event) => event.key === 'Enter' && editor.commands.focus()}
        />
        {canEdit && <SaveLabel state={save} />}
        {doc.role === 'owner' ? (
          <button className="button primary" onClick={() => setSharing(true)}>
            <Share2 size={16} /> Share
            {doc.shares.length > 0 && <span className="share-count">{doc.shares.length}</span>}
          </button>
        ) : (
          <span className="tag from">
            From {firstName(doc.owner)} · {ROLE_LABEL[doc.role]}
          </span>
        )}
        <Avatar user={user} />
      </header>

      {canEdit && <Toolbar editor={editor} />}

      <main className="desk">
        {(save.kind === 'conflict' || save.kind === 'refused') && (
          <div className="banner error" role="alert">
            <p className="grow">
              {save.message} {save.kind === 'conflict' && 'Your latest changes are not saved.'}
            </p>
            <button className="button" onClick={saveAsCopy}>
              Save mine as a copy
            </button>
            {save.kind === 'conflict' && (
              <button className="button" onClick={onReload}>
                Discard mine and load theirs
              </button>
            )}
          </div>
        )}
        {notice && (
          <div className="banner" role="status">
            <p className="grow">{notice}</p>
            <button className="icon-button" onClick={() => setNotice('')} aria-label="Dismiss">
              <X size={16} />
            </button>
          </div>
        )}
        <div className="sheet" onClick={(e) => e.target === e.currentTarget && editor.commands.focus('end')}>
          <EditorContent editor={editor} />
        </div>
      </main>
      {sharing && (
        <ShareDialog doc={doc} onChange={onDocChange} onClose={() => setSharing(false)} />
      )}
    </div>
  )
}

function SaveLabel({ state }: { state: SaveState }) {
  const text = {
    saved: 'Saved',
    saving: 'Saving…',
    retrying: 'Offline, retrying…',
    conflict: 'Not saved',
    refused: 'Not saved',
  }[state.kind]
  return (
    <span className={`save-label ${state.kind}`} role="status">
      {text}
    </span>
  )
}
