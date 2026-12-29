// workflow: a way out is no step after the others, and what was passed over is not called done.
import { describe, expect, test } from 'bun:test'
import { mutation } from '@/api/runtime'
import { blocked, sentBack, trackOf, type WorkflowEntry, type WorkflowState } from './workflow'

const states: WorkflowState[] = [...['draft', 'open', 'paid', 'shipped'].map((key) => ({ key, label: key })), { key: 'cancelled', label: 'cancelled', tone: 'danger', exit: true }]
const track = (current: string, ...passed: string[]) => trackOf(states, current, passed.map((state): WorkflowEntry => ({ state, at: '' }))).map(({ key, state }) => `${key} ${state}`)

describe('trackOf', () => {
  test('before the current one is done; a way out is not shown while it is not taken', () => {
    expect(track('paid')).toEqual(['draft done', 'open done', 'paid current', 'shipped upcoming'])
  })

  test('once taken it ends the track, after what the record had', () => {
    expect(track('cancelled', 'draft', 'open', 'cancelled')).toEqual(['draft done', 'open done', 'cancelled current'])
    expect(track('cancelled')).toEqual(['cancelled current'])
    expect(trackOf(states, 'cancelled').at(-1)?.tone).toBe('danger')
  })

  test('a state nobody listed stands under its own key, never as the first one', () => {
    expect(track('on_hold')).toEqual(['on_hold current'])
    expect(track('on_hold', 'draft', 'on_hold')).toEqual(['draft done', 'on_hold current'])
    expect(track('')).toEqual(['draft upcoming', 'open upcoming', 'paid upcoming', 'shipped upcoming'])
  })

  test('with a history: a state it never had was skipped, one it was sent back from lies ahead again', () => {
    expect(track('paid', 'draft', 'paid')).toEqual(['draft done', 'open skipped', 'paid current', 'shipped upcoming'])
    expect(track('draft', 'draft', 'open', 'draft')).toEqual(['draft current', 'open upcoming', 'paid upcoming', 'shipped upcoming'])
  })
})

test('blocked: somebody else does it, or something is missing', () => {
  const call = mutation<{ id: string }, { status: string }, unknown>({ name: 'updateOrder', method: 'PATCH', path: '/orders/{id}', pathParameters: ['id'], body: true, content: true })
  expect(blocked({ to: 'paid', label: 'Mark as paid', call })).toBe(false)
  expect(blocked({ to: 'paid', label: 'Mark as paid', call, why: 'It has no number yet.' })).toBe(true)
  expect(blocked({ to: 'paid', label: 'Mark as paid', who: 'Accounting' })).toBe(true)
})

test('sentBack: only the last entry, and only when it went back on the way', () => {
  const history = (...passed: string[]): WorkflowEntry[] => passed.map((state) => ({ state, at: '' }))
  expect(sentBack(states, history('draft', 'open', 'draft'))?.state).toBe('draft')
  for (const passed of [history('draft', 'open'), history('draft', 'open', 'draft', 'open'), history('open', 'cancelled'), history('cancelled', 'draft'), history('draft'), []]) expect(sentBack(states, passed)).toBeUndefined()
})
