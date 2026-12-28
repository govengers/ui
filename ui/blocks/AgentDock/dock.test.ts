import { describe, expect, test } from 'bun:test'
import { answering, streams, thinking, thread, turnOf, type ChatMessage } from './dock'

const message = (id: string, role: ChatMessage['role'], createdAt: string): ChatMessage => ({ id, role, text: id, createdAt })

describe('dock', () => {
  test('the thread is oldest first', () => {
    const late = message('b', 'agent', '2026-11-02T10:00:01Z')
    const early = message('a', 'user', '2026-11-02T11:00:00+02:00')
    expect(thread([late, early]).map(item => item.id)).toEqual(['a', 'b'])
  })

  test('thinking while the newest message is the user\'s', () => {
    expect(thinking([])).toBe(false)
    expect(thinking([message('a', 'user', '1')])).toBe(true)
    expect(thinking([message('a', 'user', '1'), message('b', 'agent', '2')])).toBe(false)
  })

  test('thinking while a run has started and not written; a failed run is not thinking', () => {
    const empty = { ...message('b', 'agent', '2'), text: ' \n', streaming: true }
    expect(thinking([empty])).toBe(true)
    expect(thinking([{ ...empty, text: 'Hi' }])).toBe(false)
    expect(thinking([{ ...empty, streaming: false }])).toBe(false)
    expect(thinking([{ ...empty, error: 'No answer from the model.' }])).toBe(false)
    expect(thinking([{ ...empty, error: '' }])).toBe(true)
    expect(thinking([{ ...message('a', 'user', '1'), error: 'The assistant is switched off.' }])).toBe(false)
  })

  test('the agent answers from the question until its newest message has ended', () => {
    const question = message('a', 'user', '1')
    const streaming = { ...message('b', 'agent', '2'), streaming: true }
    expect(answering([])).toBe(false)
    expect(answering([question])).toBe(true)
    expect(answering([question, streaming])).toBe(true)
    expect(answering([question, { ...streaming, streaming: false }])).toBe(false)
    expect(answering([streaming, message('c', 'agent', '3')])).toBe(false)
    expect(answering([{ ...streaming, error: 'No answer.' }])).toBe(false)
  })

  test('the same message is the same row, a changed one another', () => {
    const answer = { ...message('b', 'agent', '2'), streaming: true }
    const row = turnOf(answer)
    expect(row).toMatchObject({ id: 'b', from: 'agent', at: '2', text: 'b', streaming: true })
    expect(row.message).toBe(answer)
    expect(turnOf(answer)).toBe(row)
    expect(turnOf({ ...answer })).not.toBe(row)
    expect(streams({ ...answer, error: 'No answer.' })).toBe(false)
  })
})
