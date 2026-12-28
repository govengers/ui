import { describe, expect, test } from 'bun:test'
import { facesOf, heldSince, isDone, shownIn, standingOf, waitingFor, type RoutePerson, type RouteStep } from './route'

const yes = (name: string, at?: string): RoutePerson => ({ name, answer: 'approved', at })
const open = (name: string): RoutePerson => ({ name })
const step = (people: RoutePerson[], need?: 'all' | 'one'): RouteStep => ({ people, need })

describe('route', () => {
  test('all of a step have to agree unless one is enough', () => {
    expect(isDone(step([yes('A'), open('B')]))).toBe(false)
    expect(isDone(step([yes('A'), open('B')], 'one'))).toBe(true)
    expect(isDone(step([open('A'), open('B')], 'one'))).toBe(false)
    expect(isDone(step([]))).toBe(false)
  })

  test('it stands at the first step that has not agreed, since the step before agreed: two people of one step wait side by side', () => {
    const steps = [step([yes('A', '2027-01-05T09:00:00Z')]), step([yes('B', '2027-01-08T09:00:00Z'), open('C')]), step([open('D')])]
    expect(standingOf(steps, '2027-01-04T09:00:00Z')).toEqual({ states: ['done', 'waiting', 'next'], at: 1, since: '2027-01-05T09:00:00Z' })
    expect(waitingFor(steps).map(({ name }) => name)).toEqual(['C'])
    expect(standingOf([step([open('A')])], '2027-01-04T09:00:00Z').since).toBe('2027-01-04T09:00:00Z')
    // When the one before agreed is not known: then not that B has had it since it was asked for.
    expect(standingOf([step([yes('A')]), step([open('B')])], '2027-01-04T09:00:00Z').since).toBeUndefined()
  })

  test('who took over has it since then', () => {
    const over: RoutePerson = { name: 'C', handedFrom: { name: 'B', at: '2027-01-09T09:00:00Z' } }
    const { since } = standingOf([step([yes('A', '2027-01-05T09:00:00Z')]), step([over, open('D')])])
    expect(since).toBe('2027-01-05T09:00:00Z')
    expect(heldSince(over, since)).toBe('2027-01-09T09:00:00Z')
    expect(heldSince(open('D'), since)).toBe('2027-01-05T09:00:00Z')
    // Handed over before it came to them.
    expect(heldSince({ name: 'C', handedFrom: { name: 'B', at: '2027-01-02T09:00:00Z' } }, since)).toBe('2027-01-05T09:00:00Z')
  })

  test('sent back it waits for nobody on the route, but for the one who asked', () => {
    const steps = [step([yes('A', '2027-01-05T09:00:00Z')]), step([{ name: 'B', answer: 'sentBack', at: '2027-01-06T09:00:00Z' }]), step([open('C')])]
    expect(standingOf(steps)).toEqual({ states: ['done', 'back', 'next'], at: 1, since: '2027-01-06T09:00:00Z' })
    expect(waitingFor(steps)).toEqual([])
    expect(waitingFor(steps, { name: 'Jonas Eide' })).toEqual([{ name: 'Jonas Eide' }])
    // When is not known: then not the time of an answer before it.
    expect(standingOf([steps[0]!, step([{ name: 'B', answer: 'sentBack' }])], '2027-01-04T09:00:00Z').since).toBeUndefined()
  })

  test('sent back to somebody on the route, it waits there, since then', () => {
    const steps = [step([open('A')]), step([{ name: 'B', answer: 'sentBack', at: '2027-01-06T09:00:00Z' }])]
    expect(standingOf(steps, '2027-01-04T09:00:00Z')).toEqual({ states: ['waiting', 'next'], at: 0, since: '2027-01-06T09:00:00Z' })
  })

  test('where only some faces fit, those it hangs on are among them, in their order', () => {
    const names = (people: readonly RoutePerson[]): string[] => people.map(({ name }) => name)
    expect(names(facesOf(step([yes('A'), yes('B'), yes('C'), open('D')]), 3))).toEqual(['A', 'B', 'D'])
    expect(names(facesOf(step([yes('A'), open('B')]), 3))).toEqual(['A', 'B'])
    expect(names(facesOf(step([open('A'), open('B'), open('C'), { name: 'D', answer: 'sentBack' }]), 3))).toEqual(['A', 'B', 'D'])
  })

  test('all agreed: past the last step; where one was enough only that one is shown', () => {
    const last = step([open('A'), yes('B')], 'one')
    expect(standingOf([last]).at).toBe(1)
    expect(shownIn(last).map(({ name }) => name)).toEqual(['B'])
    expect(shownIn(step([open('A'), open('B')], 'one'))).toHaveLength(2)
  })
})
