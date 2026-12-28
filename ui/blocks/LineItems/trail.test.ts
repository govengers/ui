import { expect, test } from 'bun:test'
import { createTrail, type Step } from './trail'

/** A step that writes down what happens to it; `empty`: there is nothing left to do. */
function steps() {
  const trail = createTrail()
  const seen: string[] = []
  const step = (name: string, empty = false): Step => {
    const own: Step = {
      back: () => !empty && (seen.push(`-${name}`), trail.undid(own), true),
      forth: () => !empty && (seen.push(`+${name}`), trail.did(own), true),
    }
    trail.did(own)
    return own
  }
  return { trail, seen, step }
}

test('back and forth in order, and nothing at the ends', () => {
  const { trail, seen, step } = steps()
  step('a')
  step('b')
  expect([trail.undo(), trail.undo(), trail.undo(), trail.redo(), trail.redo(), trail.redo()]).toEqual([true, true, false, true, true, false])
  expect(seen).toEqual(['-b', '-a', '+a', '+b'])
})

test('a step that finds nothing to do is passed over', () => {
  const { trail, seen, step } = steps()
  step('a')
  step('gone', true)
  expect([trail.undo(), seen]).toEqual([true, ['-a']])
})

test('something new ends what could have been done again; one taken back elsewhere does not', () => {
  const { trail, seen, step } = steps()
  const a = step('a')
  step('b')
  a.back()
  trail.undo()
  expect([trail.redo(), trail.redo(), trail.redo()]).toEqual([true, true, false])
  trail.undo()
  step('c')
  expect([trail.redo(), seen]).toEqual([false, ['-a', '-b', '+b', '+a', '-a']])
})
