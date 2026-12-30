import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError, type DocPatch } from './api'
import { Autosaver, type SaveState } from './autosaver'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function setup(save: (base: number, patch: DocPatch) => Promise<{ version: number }>) {
  const states: SaveState['kind'][] = []
  const spy = vi.fn(save)
  return { saver: new Autosaver(1, spy, (s) => states.push(s.kind), 100, 1000), spy, states }
}

test('a burst of edits becomes one save with the latest values', async () => {
  const { saver, spy, states } = setup(async (base) => ({ version: base + 1 }))
  saver.change({ content: 'a' })
  saver.change({ content: 'ab' })
  saver.change({ title: 'T' })
  await vi.advanceTimersByTimeAsync(100)
  expect(spy.mock.calls).toEqual([[1, { content: 'ab', title: 'T' }]])
  expect(states.at(-1)).toBe('saved')
  expect(saver.dirty).toBe(false)
})

test('an edit made during a save waits and uses the new version', async () => {
  let finishFirst = (_: { version: number }) => {}
  const { saver, spy } = setup((base) =>
    base === 1 ? new Promise((done) => (finishFirst = done)) : Promise.resolve({ version: 3 }),
  )
  saver.change({ content: 'a' })
  await vi.advanceTimersByTimeAsync(100)
  saver.change({ content: 'ab' })
  await vi.advanceTimersByTimeAsync(100)
  expect(spy).toHaveBeenCalledTimes(1)
  finishFirst({ version: 2 })
  await vi.advanceTimersByTimeAsync(0)
  expect(spy).toHaveBeenLastCalledWith(2, { content: 'ab' })
  expect(saver.version).toBe(3)
})

test('edits survive a lost connection and are retried', async () => {
  let online = false
  const { saver, spy, states } = setup(async () => {
    if (!online) throw new ApiError(0, 'offline')
    return { version: 2 }
  })
  saver.change({ content: 'kept' })
  await vi.advanceTimersByTimeAsync(100)
  expect(states.at(-1)).toBe('retrying')
  expect(saver.dirty).toBe(true)
  online = true
  await vi.advanceTimersByTimeAsync(1000)
  expect(spy).toHaveBeenLastCalledWith(1, { content: 'kept' })
  expect(states.at(-1)).toBe('saved')
})

test('a conflict stops saving instead of overwriting', async () => {
  const { saver, spy, states } = setup(async () => {
    throw new ApiError(409, 'Bob saved a newer version.')
  })
  saver.change({ content: 'mine' })
  await vi.advanceTimersByTimeAsync(100)
  saver.change({ content: 'mine, more' })
  await vi.advanceTimersByTimeAsync(10_000)
  expect(spy).toHaveBeenCalledTimes(1)
  expect(states.at(-1)).toBe('conflict')
  expect(saver.dirty).toBe(true)
})
