import { describe, expect, test } from 'bun:test'
import { following, nearEnd } from './reading'
import { arrivals, byDay, dayOf, type ListMessage } from './rows'

const message = (id: string, from: string, at: string): ListMessage => ({ id, from, at, text: id })
/** The groups of a conversation as ids, one string per group, `|` before the new ones. */
function groups(messages: readonly ListMessage[], options?: Parameters<typeof byDay>[1]): Record<string, string[]> {
  return Object.fromEntries(byDay(messages, options).map((day) => [day.key, day.parts.flatMap((part) => part.rows.reduce<string[]>((all, { message: { id }, first }, index) => {
    if (first) all.push((part.news && index === 0 ? '|' : '') + id)
    else all[all.length - 1] += `+${id}`
    return all
  }, []))]))
}

describe('the rows of a conversation', () => {
  test('one person within five minutes of the first message is one group, and every day begins one', () => {
    expect(groups([
      message('a', 'ines', '2027-01-18T23:57:00'),
      message('b', 'ines', '2027-01-18T23:59:00'),
      message('c', 'ines', '2027-01-19T00:00:30'), // 3 minutes later, on another day
      message('d', 'ines', '2027-01-19T00:04:00'),
      message('e', 'ines', '2027-01-19T00:05:30'), // 5 minutes after c
      message('f', 'bo', '2027-01-19T00:05:40'),
      message('g', 'ines', '2027-01-19T00:05:50'),
    ])).toEqual({ '2027-01-18': ['a+b'], '2027-01-19': ['c+d', 'e', 'f', 'g'] })
  })

  test('the new ones begin a group of their own, also in the middle of one and at the start of a day', () => {
    const three = [message('a', 'bo', '2027-01-19T08:00:00'), message('b', 'bo', '2027-01-19T08:01:00'), message('c', 'bo', '2027-01-20T08:01:00')]
    expect(groups(three, { newFrom: 'b' })).toEqual({ '2027-01-19': ['a', '|b'], '2027-01-20': ['c'] })
    expect(groups(three, { newFrom: 'c' })).toEqual({ '2027-01-19': ['a+b'], '2027-01-20': ['|c'] })
    expect(groups(three, { newFrom: 'gone' })).toEqual({ '2027-01-19': ['a+b'], '2027-01-20': ['c'] })
  })

  test('who answers themselves in a thread stands there with their name again', () => {
    const thread = [message('a', 'bo', '2027-01-19T08:00:00'), message('b', 'bo', '2027-01-19T08:01:00'), message('c', 'bo', '2027-01-19T08:02:00')]
    expect(groups(thread, { opening: 'a' })).toEqual({ '2027-01-19': ['a', 'b+c'] })
  })

  test('a day is the reader\'s own', () => {
    expect(dayOf('2027-01-19T07:31:00.000')).toBe('2027-01-19')
    expect(dayOf(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
  })

  test('what came in is what stands after the last known one; another conversation is no arrival', () => {
    const now = ['o', 'a', 'x', 'b', 'c', 'd'].map((id) => ({ id }))
    expect(arrivals(['a', 'b'], now)?.map(({ id }) => id)).toEqual(['c', 'd']) // o above and x in between are none
    expect(arrivals(['a', 'b', 'deleted'], now)?.map(({ id }) => id)).toEqual(['c', 'd'])
    expect(arrivals(['a', 'd'], now)).toEqual([])
    expect(arrivals(['y', 'z'], now)).toBeUndefined()
    expect(arrivals([], now)).toBeUndefined()
  })
})

describe('following the end', () => {
  test.each([
    ['down to within a line of the end', 500, 590, 1000, 400, true],
    ['down, still more than a line above it', 0, 570, 1000, 400, false],
    ['up by less than a line', 600, 590, 1000, 400, false],
    ['up by 1 px from the end', 600, 599, 1000, 400, false],
    ['up by half a pixel', 600, 599.5, 1000, 400, false],
  ])('after a scroll %s', (_, previousTop, scrollTop, scrollHeight, clientHeight, follows) => {
    expect(following(previousTop, scrollTop, scrollHeight, clientHeight, 24)).toBe(follows)
  })
  test('a list shorter than its box is at its end', () => {
    expect(nearEnd(0, 300, 400, 20)).toBe(true)
  })
})
