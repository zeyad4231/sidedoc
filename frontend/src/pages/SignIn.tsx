import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Avatar } from '../components/ui'
import { api, type User } from '../lib/api'

export function SignIn({ onSignIn }: { onSignIn: (user: User) => void }) {
  const [users, setUsers] = useState<User[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.demoUsers().then(setUsers, (e: Error) => setError(e.message))
  }, [])

  async function choose(user: User) {
    setBusy(true)
    setError('')
    try {
      onSignIn(await api.signIn(user.id))
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="sign-in">
      <div className="brand">
        <img src="/favicon.svg" alt="" width={34} height={34} /> Sidedoc
      </div>
      <h1>Who are you today?</h1>
      <p>
        These are demo accounts, so there's no password. To see sharing from both sides, use a
        second account in a private window.
      </p>
      <ul>
        {users.map((user) => (
          <li key={user.id}>
            <button onClick={() => choose(user)} disabled={busy}>
              <Avatar user={user} />
              <span className="grow">
                {user.name}
                <small>{user.email}</small>
              </span>
              <ArrowRight size={18} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </main>
  )
}
