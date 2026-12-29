import { afterEach, describe, expect, test } from 'bun:test'
import { startOfDay, subDays } from 'date-fns'
import { formatAge } from '../../../ui/format'
import { createClock, installClock } from './clock'

const start = Date.parse('2027-01-14T09:40')
const minute = 60_000

describe('the clock of a world', () => {
  test('starts at its moment and runs on; paused it stands still and holds back what was planned', async () => {
    const clock = createClock(() => start)
    expect(clock.now() - start).toBeLessThan(100)
    let ran = 0
    clock.after(10, () => { ran += 1 })
    clock.pause()
    const stood = clock.now()
    await new Promise((resolve) => setTimeout(resolve, 25))
    expect([clock.now(), ran]).toEqual([stood, 0])
    clock.resume()
    await new Promise((resolve) => setTimeout(resolve, 25))
    expect(clock.now()).toBeGreaterThan(stood)
    expect(ran).toBe(1)
  })

  test('a jump runs what was due on the way, in order and each at its own time; reset forgets the rest', () => {
    const clock = createClock(() => start)
    clock.pause()
    const seen: string[] = []
    const note = (name: string) => () => void seen.push(`${name} ${Math.round((clock.now() - start) / minute)}`)
    clock.after(30 * minute, note('ships'))
    clock.after(10 * minute, () => {
      note('answers')()
      clock.after(5 * minute, note('thanks')) // planned on the way, still due before the end of the jump
    })
    const cancel = clock.after(20 * minute, note('never'))
    clock.after(90 * minute, note('later'))
    cancel()
    clock.set(start + 40 * minute)
    expect(seen).toEqual(['answers 10', 'thanks 15', 'ships 30'])
    clock.reset()
    expect(clock.now()).toBe(start)
    clock.set(start + 120 * minute)
    expect(seen).toHaveLength(3)
  })

  test('what is planned for next month waits: a timer of the browser counts 24 days at most, and runs a longer one at once', async () => {
    const clock = createClock(() => start)
    let ran = 0
    clock.after(40 * 24 * 60 * minute, () => { ran += 1 })
    await new Promise((resolve) => setTimeout(resolve, 25))
    expect(ran).toBe(0)
    clock.set(start + 41 * 24 * 60 * minute)
    expect(ran).toBe(1)
    clock.reset()
  })
})

test('several due at once: one that takes another back or pauses the clock is heard by the rest', async () => {
  const clock = createClock(() => start)
  const ran: string[] = []
  let takeBack = (): void => undefined
  clock.after(1, () => { ran.push('one'); takeBack() })
  takeBack = clock.after(1, () => { ran.push('taken back') })
  clock.after(1, () => { ran.push('three'); clock.pause() })
  clock.after(1, () => { ran.push('four') })
  // Busy past all of them, as a page that renders: they are due in one timer.
  for (const until = performance.now() + 5; performance.now() < until;);
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(ran).toEqual(['one', 'three'])
  clock.resume()
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(ran).toEqual(['one', 'three', 'four'])
})

describe('as the Date of a page', () => {
  let restore: (() => void) | undefined
  afterEach(() => restore?.())

  test('every piece counts from it: new Date(), Date.now(), relative times, date-fns', () => {
    const clock = createClock(() => start)
    clock.pause()
    clock.reset() // it ran until it rested: now and then a millisecond
    restore = installClock(clock)
    expect(Date.now()).toBe(start)
    expect(new Date().getTime()).toBe(start)
    expect(new Date('2027-01-14T09:40').getTime()).toBe(start)
    expect(new Date(2027, 0, 14).getDate()).toBe(14)
    expect(new Date() instanceof Date).toBe(true)
    expect(Date.UTC(1970, 0, 1)).toBe(0)
    expect(formatAge('2027-01-14T07:40', 'en')).toBe('2 hours ago')
    expect(subDays(startOfDay(new Date()), 7).getDate()).toBe(7)
    clock.set(start + 60 * minute)
    expect(formatAge('2027-01-14T07:40', 'en')).toBe('3 hours ago')
    restore()
    restore = undefined
    expect(Math.abs(Date.now() - start)).toBeGreaterThan(minute)
  })
})
