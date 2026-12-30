import { ApiError, type DocPatch } from './api'

export type SaveState =
  | { kind: 'saved' }
  | { kind: 'saving' }
  | { kind: 'retrying' }
  /** Someone else saved first. */
  | { kind: 'conflict'; message: string }
  /** The server refused the change, for example because access was removed. */
  | { kind: 'refused'; message: string }

type Save = (baseVersion: number, patch: DocPatch) => Promise<{ version: number }>

/**
 * Saves edits a moment after typing stops.
 *
 * - Only one save runs at a time, so saves from one tab can't conflict with
 *   each other. Edits made meanwhile are merged and sent next.
 * - If the server can't be reached, edits are kept and retried.
 * - On a conflict or refusal it stops, and the person decides what to do.
 */
export class Autosaver {
  private pending: DocPatch = {}
  private running: Promise<void> | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private stopped = false

  constructor(
    public version: number,
    private save: Save,
    private onState: (state: SaveState) => void,
    private delay = 700,
    private retryDelay = 3000,
  ) {}

  get dirty(): boolean {
    return this.running !== null || Object.keys(this.pending).length > 0
  }

  change(patch: DocPatch): void {
    this.pending = { ...this.pending, ...patch }
    if (this.stopped) return
    this.onState({ kind: 'saving' })
    this.schedule(this.delay)
  }

  /** Save now. Resolves once everything is saved or a save has failed. */
  async flush(): Promise<void> {
    clearTimeout(this.timer)
    this.running ??= this.drain().finally(() => {
      this.running = null
    })
    await this.running
  }

  private schedule(delay: number): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), delay)
  }

  private async drain(): Promise<void> {
    while (!this.stopped && Object.keys(this.pending).length > 0) {
      const patch = this.pending
      this.pending = {}
      try {
        this.version = (await this.save(this.version, patch)).version
        if (Object.keys(this.pending).length === 0) this.onState({ kind: 'saved' })
      } catch (error) {
        // Put the failed edits back, under anything typed since.
        this.pending = { ...patch, ...this.pending }
        this.handleFailure(error)
        return
      }
    }
  }

  private handleFailure(error: unknown): void {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
      this.stopped = true
      this.onState({
        kind: error.status === 409 ? 'conflict' : 'refused',
        message: error.message,
      })
    } else {
      this.onState({ kind: 'retrying' })
      this.schedule(this.retryDelay)
    }
  }
}
