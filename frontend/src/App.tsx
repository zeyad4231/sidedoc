import { useEffect, useState } from 'react'
import { Route, Routes, useParams } from 'react-router'
import { api, ApiError, type User } from './lib/api'
import { Dashboard } from './pages/Dashboard'
import { DocumentPage } from './pages/DocumentPage'
import { SignIn } from './pages/SignIn'

export function App() {
  // undefined: still checking. null: signed out.
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    api.me().then(setUser, (e: ApiError) => (e.status === 401 ? setUser(null) : setError(e.message)))
  }, [])

  if (error) return <p className="page-message">{error}</p>
  if (user === undefined) return <p className="page-message">Loading…</p>
  // Shown in place, so a document link still opens after signing in.
  if (user === null) return <SignIn onSignIn={setUser} />

  const signedOut = () => setUser(null)
  return (
    <Routes>
      <Route path="/doc/:id" element={<DocumentRoute user={user} onSignedOut={signedOut} />} />
      <Route path="*" element={<Dashboard user={user} onSignedOut={signedOut} />} />
    </Routes>
  )
}

function DocumentRoute(props: { user: User; onSignedOut: () => void }) {
  const { id } = useParams()
  return <DocumentPage key={id} id={id!} {...props} />
}
