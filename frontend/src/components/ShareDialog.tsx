import { type FormEvent, useEffect, useState } from 'react'
import { Link2 } from 'lucide-react'
import { api, type Doc, type ShareRole, type User } from '../lib/api'
import { Avatar, Modal } from './ui'

interface Props {
  doc: Doc
  onChange: (doc: Doc) => void
  onClose: () => void
}

export function ShareDialog({ doc, onChange, onClose }: Props) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<ShareRole>('editor')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [people, setPeople] = useState<User[]>([])

  useEffect(() => {
    api.demoUsers().then(setPeople, () => {}) // Only suggestions; typing still works.
  }, [])

  const taken = new Set([doc.owner.id, ...doc.shares.map((s) => s.user.id)])
  const suggestions = people.filter((person) => !taken.has(person.id))

  async function run(action: () => Promise<Doc>): Promise<boolean> {
    setBusy(true)
    setError('')
    try {
      onChange(await action())
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (await run(() => api.share(doc.id, email, role))) setEmail('')
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopied(true)
    } catch {
      setError("Couldn't copy. Copy the link from the address bar instead.")
    }
  }

  return (
    <Modal title="Share this document" onClose={onClose}>
      <form className="share-form" onSubmit={submit}>
        <label className="grow">
          Email
          <input
            type="email"
            required
            autoFocus
            list="people"
            placeholder="bob@sidedoc.demo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <datalist id="people">
          {suggestions.map((person) => (
            <option key={person.id} value={person.email}>
              {person.name}
            </option>
          ))}
        </datalist>
        <label>
          Access
          <select value={role} onChange={(e) => setRole(e.target.value as ShareRole)}>
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
        </label>
        <button className="button primary" disabled={busy}>
          Share
        </button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <h3>People with access</h3>
      <ul className="people">
        <li>
          <Avatar user={doc.owner} />
          <span className="grow">
            {doc.owner.name}
            <small>{doc.owner.email}</small>
          </span>
          <span className="muted">Owner</span>
        </li>
        {doc.shares.map((share) => (
          <li key={share.user.id}>
            <Avatar user={share.user} />
            <span className="grow">
              {share.user.name}
              <small>{share.user.email}</small>
            </span>
            <select
              aria-label={`Access for ${share.user.name}`}
              value={share.role}
              disabled={busy}
              onChange={(e) =>
                run(() => api.share(doc.id, share.user.email, e.target.value as ShareRole))
              }
            >
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button
              className="button quiet"
              disabled={busy}
              aria-label={`Remove ${share.user.name}`}
              onClick={() => run(() => api.unshare(doc.id, share.user.id))}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <footer>
        <button className="button" onClick={copyLink}>
          <Link2 size={16} /> {copied ? 'Link copied' : 'Copy link'}
        </button>
        <span className="muted">Only people listed here can open it.</span>
      </footer>
    </Modal>
  )
}
