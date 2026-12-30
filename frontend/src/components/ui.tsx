import { type ReactNode, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { User } from '../lib/api'
import { colourOf } from '../lib/format'

export function Avatar({ user }: { user: User }) {
  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .join('')
  return (
    <span className="avatar" style={{ background: colourOf(user) }} title={user.name} aria-hidden>
      {initials}
    </span>
  )
}

/** A native <dialog>: focus trapping and Escape come from the browser. */
export function Modal(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={props.title}
      onCancel={(event) => {
        event.preventDefault()
        props.onClose()
      }}
      onMouseDown={(event) => event.target === ref.current && props.onClose()}
    >
      <div className="modal-body">
        <header>
          <h2>{props.title}</h2>
          <button className="icon-button" onClick={props.onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        {props.children}
      </div>
    </dialog>
  )
}
