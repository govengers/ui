// A talk and a clock that is not the office's: who speaks when, and when somebody can be reached again.
import { describe, expect, test } from 'bun:test'
import type { Huddle } from '../types'
import { on } from '../time'
import { minutesOf, speakerIn, startOf } from './talks'

describe('who speaks', () => {
  const talk: Huddle = { id: 'seun', state: 'running', people: ['ines', 'seun'], muted: false }
  test('they take turns with a breath between them, and nobody speaks twice at once', () => {
    expect([1, 4, 5, 7, 11, 13].map((second) => speakerIn(talk, 'ines', second))).toEqual(['seun', 'seun', undefined, 'ines', undefined, 'seun'])
  })
  test('nobody hears whoever is muted, nor anybody while the line is cut', () => {
    const seconds = Array.from({ length: 60 }, (_, second) => second)
    expect(seconds.map((second) => speakerIn({ ...talk, muted: true }, 'ines', second))).not.toContain('ines')
    expect(new Set(seconds.map((second) => speakerIn({ ...talk, lostAt: on(19, '08:55') }, 'ines', second)))).toEqual(new Set([undefined]))
    expect(speakerIn({ ...talk, people: ['ines'] }, 'ines', 8)).toBeUndefined()
  })
  test('a talk of a few seconds is under a minute', () => {
    expect([12, 59, 60, 131].map(minutesOf)).toEqual([0, 0, 1, 2])
  })
})

describe('when somebody begins to work', () => {
  const porto = { hours: ['08:00', '17:00'] as const, hoursAhead: -1 }
  test('Matteo at 07:52 of his clock: in eight minutes, which is nine o\'clock here', () => {
    expect(startOf(porto, on(19, '08:52'))).toEqual({ at: on(19, '09:00'), theirs: on(19, '08:00') })
    expect(startOf(porto, on(19, '09:00'))).toBeUndefined()
  })
  test('in the evening it is the next morning, on Friday evening and at the weekend it is Monday', () => {
    expect(startOf(porto, on(19, '18:30'))?.at).toBe(on(20, '09:00'))
    expect(startOf(porto, on(22, '18:00'))?.at).toBe(on(25, '09:00'))
    expect(startOf(porto, on(23, '11:00'))?.at).toBe(on(25, '09:00'))
  })
})
