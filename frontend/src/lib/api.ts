export type Role = 'owner' | 'editor' | 'viewer'
export type ShareRole = 'editor' | 'viewer'

export interface User {
  id: number
  email: string
  name: string
}

export interface DocSummary {
  id: string
  title: string
  owner: User
  role: Role
  shared_with: number
  updated_at: string
  updated_by: User
}

export interface Doc extends DocSummary {
  content: string
  version: number
  shares: { user: User; role: ShareRole }[]
}

export interface DocPatch {
  title?: string
  content?: string
}

/** status 0 means the server couldn't be reached. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.")
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (response.ok) return data as T
  // Our own errors are strings. FastAPI's validation errors are lists of details.
  const message =
    typeof data?.detail === 'string'
      ? data.detail
      : response.status === 422
        ? 'That input is too long or not valid.'
        : 'Something went wrong. Try again.'
  throw new ApiError(response.status, message)
}

export const api = {
  demoUsers: () => request<User[]>('GET', '/users'),
  me: () => request<User>('GET', '/session'),
  signIn: (userId: number) => request<User>('POST', '/session', { user_id: userId }),
  signOut: () => request<void>('DELETE', '/session'),

  list: () => request<{ owned: DocSummary[]; shared: DocSummary[] }>('GET', '/documents'),
  get: (id: string) => request<Doc>('GET', `/documents/${id}`),
  create: (doc: DocPatch = {}) => request<Doc>('POST', '/documents', doc),
  save: (id: string, baseVersion: number, patch: DocPatch) =>
    request<Doc>('PATCH', `/documents/${id}`, { base_version: baseVersion, ...patch }),
  remove: (id: string) => request<void>('DELETE', `/documents/${id}`),
  importFile: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ document: Doc; warnings: string[] }>('POST', '/documents/import', form)
  },

  share: (id: string, email: string, role: ShareRole) =>
    request<Doc>('PUT', `/documents/${id}/shares`, { email, role }),
  unshare: (id: string, userId: number) =>
    request<Doc>('DELETE', `/documents/${id}/shares/${userId}`),
}
