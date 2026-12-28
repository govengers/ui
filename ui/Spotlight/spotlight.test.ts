import { describe, expect, test } from 'bun:test'
import { along, dockBubble, placeBubble, ringOf, ringRadius, scrollFor, tipOf, type Box } from './spotlight'

const view: Box = { top: 0, left: 0, width: 1000, height: 800 }
const phone: Box = { top: 0, left: 0, width: 390, height: 844 }
const bubble = { width: 300, height: 120 }
const box = (top: number, left: number, width: number, height: number): Box => ({ top, left, width, height })
const covers = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

describe('placeBubble', () => {
  test('below the target, on its left edge; on its right edge from right to left', () => {
    expect(placeBubble(box(100, 400, 200, 40), bubble, view)).toEqual({ top: 152, left: 400, side: 'bottom' })
    expect(placeBubble(box(100, 400, 200, 40), bubble, view, { rtl: true })).toEqual({ top: 152, left: 300, side: 'bottom' })
  })

  test('above when there is no room below, beside a target as high as the screen', () => {
    expect(placeBubble(box(700, 400, 200, 40), bubble, view)).toEqual({ top: 568, left: 400, side: 'top' })
    expect(placeBubble(box(20, 0, 260, 760), bubble, view)).toEqual({ top: 20, left: 272, side: 'right' })
    expect(placeBubble(box(20, 700, 300, 760), bubble, view).side).toBe('left')
  })

  test('never covers a target that leaves room anywhere, and never leaves the screen', () => {
    for (let top = -40; top < 800; top += 37) for (let left = -60; left < 1000; left += 53) for (const [width, height] of [[40, 24], [320, 44], [700, 300], [240, 700]] as const) {
      const target = box(top, left, width, height)
      const placed = placeBubble(target, bubble, view)
      expect(placed.top >= 12 && placed.left >= 12 && placed.top + 120 <= 788 && placed.left + 300 <= 988).toBe(true)
      if (placed.side) expect(covers({ ...placed, ...bubble }, target)).toBe(false)
    }
  })

  test('keeps the side it stands on while it fits, so that it does not jump', () => {
    const target = box(300, 300, 200, 40)
    expect(placeBubble(target, bubble, view, { side: 'top' }).side).toBe('top')
    expect(placeBubble(box(60, 300, 200, 40), bubble, view, { side: 'top' }).side).toBe('bottom')
  })

  test('a whole page as target: at its lower end corner; no target: in the middle', () => {
    expect(placeBubble(box(-200, 0, 1000, 1400), bubble, view)).toEqual({ top: 668, left: 688, side: undefined })
    expect(placeBubble(null, bubble, view)).toEqual({ top: 340, left: 350, side: undefined })
  })

  test('leaves the form a button sends readable', () => {
    const form = box(400, 20, 350, 420)
    const button = box(760, 200, 160, 48)
    const placed = placeBubble(button, { width: 340, height: 130 }, phone, { around: form })
    expect(covers({ ...placed, width: 340, height: 130 }, form)).toBe(false)
  })

  test('an on-screen keyboard takes the lower part of the screen', () => {
    expect(placeBubble(box(300, 20, 350, 44), { width: 340, height: 130 }, { ...phone, height: 420 }).side).toBe('top')
  })
})

test('dockBubble: below on a desktop, above on a phone, and not on the target', () => {
  expect(dockBubble(null, bubble, view)).toMatchObject({ top: 668, left: 350 })
  expect(dockBubble(null, bubble, phone)).toMatchObject({ top: 12, left: 45 })
  expect(dockBubble(box(20, 20, 200, 44), bubble, phone).top).toBe(712)
})

test('ringOf: outside the target, and whole at the edge of the screen', () => {
  expect(ringOf(box(100, 100, 50, 20), 2, view)).toEqual(box(98, 98, 54, 24))
  expect(ringOf(box(0, 0, 1000, 50), 2, view)).toEqual(box(2, 2, 996, 50))
  // Out of sight it keeps its size, or it would come back as a line.
  expect(ringOf(box(-90, 100, 50, 20), 2, view)).toEqual(box(-92, 98, 54, 24))
})

test('ringRadius: beside the corners of a pill, a button, a row and a look without corners', () => {
  expect([ringRadius(22, 2, 6), ringRadius(6, 2, 6), ringRadius(0, 2, 6), ringRadius(0, 2, 0)]).toEqual([24, 8, 2, 0])
})

test('tipOf: under the words, near the lower right corner, on the screen', () => {
  expect(tipOf(box(100, 100, 100, 40), view)).toEqual({ x: 180, y: 130 })
  expect(tipOf(box(100, 100, 600, 40), view)).toEqual({ x: 676, y: 130 })
  expect(tipOf(box(0, 0, 1000, 2000), view)).toEqual({ x: 976, y: 776 })
})

test('along: starts and ends where it should, bows on the way and stays near the line', () => {
  const a = { x: 100, y: 500 }
  const b = { x: 700, y: 500 }
  expect(along(a, b, 0)).toEqual(a)
  expect(along(a, b, 1)).toEqual(b)
  const half = along(a, b, 0.5)
  expect(half.x).toBe(400)
  expect(half.y).toBe(452)
  expect(along(b, a, 0.5).y).toBe(452)
  expect(along(a, a, 0.5)).toEqual(a)
})

test('scrollFor: leaves alone what stands well, follows a near one, jumps to a far one', () => {
  expect(scrollFor(box(300, 10, 200, 40), view)).toBe('none')
  expect(scrollFor(box(740, 10, 200, 40), view)).toBe('smooth')
  expect(scrollFor(box(-30, 10, 200, 40), view)).toBe('smooth')
  expect(scrollFor(box(2400, 10, 200, 40), view)).toBe('instant')
  expect(scrollFor(box(-1500, 10, 200, 40), view)).toBe('instant')
  // Taller than the screen: its beginning is enough.
  expect(scrollFor(box(20, 0, 1000, 3000), view)).toBe('none')
  // Cut off at the side of a board that scrolls.
  expect(scrollFor(box(300, 900, 200, 40), view)).toBe('smooth')
})
