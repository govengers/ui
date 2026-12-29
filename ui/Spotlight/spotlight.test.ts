import { describe, expect, test } from 'bun:test'
import { along, dockBubble, placeBubble, ringOf, ringRadius, scrollFor, sharedCorners, tipOf, type Box, type BubbleOptions } from './spotlight'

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

  test('beside a button it does not cover the one next to it, unless no other side has room', () => {
    const [save, cancel] = [box(300, 100, 80, 36), box(300, 190, 90, 36)]
    expect(placeBubble(save, bubble, view, { side: 'right' }).side).toBe('right')
    expect(placeBubble(save, bubble, view, { side: 'right', beside: [cancel] }).side).toBe('bottom')
    expect(placeBubble(box(20, 0, 260, 760), bubble, view, { beside: [box(20, 270, 90, 36)] }).side).toBe('right')
  })

  test('no room on any side of a low screen: at the end that hides less of the target', () => {
    const low: Box = { top: 0, left: 0, width: 390, height: 280 }
    const card = { width: 358, height: 135 }
    expect(placeBubble(box(150, 16, 358, 48), card, low).top).toBe(12)
    expect(placeBubble(box(90, 16, 358, 48), card, low).top).toBe(133)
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

  test('stands outside the panel its target is in, level with the target; beside the target alone when there is no room', () => {
    const dialog = box(200, 250, 420, 400)
    const field = box(300, 270, 380, 44)
    expect(placeBubble(field, { width: 280, height: 120 }, view, { around: dialog, side: 'right' })).toEqual({ top: 300, left: 682, side: 'right' })
    // A sheet at the lower edge of a phone: over all of it, so that its title and the other fields stay in sight.
    const sheet = box(400, 0, 390, 444)
    expect(placeBubble(box(560, 16, 358, 44), { width: 358, height: 130 }, phone, { around: sheet, side: 'top' })).toEqual({ top: 258, left: 16, side: 'top' })
    // The keyboard is up and leaves no room over it.
    expect(placeBubble(box(200, 16, 358, 44), { width: 358, height: 120 }, { ...phone, height: 420 }, { around: box(40, 0, 390, 380), side: 'top' })).toMatchObject({ side: 'top', top: 68 })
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

test('dockBubble: what stands right beside the target stays in sight, the field over a button', () => {
  expect(dockBubble(box(12 + bubble.height + 30, 20, 100, 44), bubble, phone).top).toBe(712)
  expect(dockBubble(box(12 + bubble.height + 60, 20, 100, 44), bubble, phone).top).toBe(12)
})

test('dockBubble: above the toasts, whose Undo it may be about, not on them', () => {
  const toast = box(712, 16, 358, 62)
  expect(dockBubble(box(20, 20, 200, 44), bubble, phone, toast).top).toBe(580)
  // Beside it on a wide screen, or with none there, nothing changes.
  expect(dockBubble(null, bubble, view, box(700, 700, 280, 60)).top).toBe(668)
  expect(dockBubble(box(20, 20, 200, 44), bubble, phone, box(0, 0, 0, 0)).top).toBe(712)
})

test('dockBubble: beside the line that stands there already, above the toasts under that one, and on a phone under it', () => {
  const first = box(668, 350, 300, 120)
  expect(dockBubble(null, bubble, view, undefined, [first]).top).toBe(536)
  expect(dockBubble(null, bubble, view, undefined, [first, box(536, 350, 300, 120)]).top).toBe(404)
  const toast = box(728, 350, 300, 60)
  expect(dockBubble(null, bubble, view, toast, [box(596, 350, 300, 120)]).top).toBe(464)
  expect(dockBubble(null, bubble, phone, undefined, [box(12, 45, 300, 120)]).top).toBe(144)
  // One that stands at its target is in nobody's way.
  expect(dockBubble(null, bubble, view, undefined, [box(100, 100, 300, 120)]).top).toBe(668)
})

test('dockBubble: what is spoken of beside the target stays free: over it at the end of the screen, clear of the toasts', () => {
  const [head, row, toast] = [box(20, 20, 400, 44), box(690, 0, 1000, 36), box(740, 700, 280, 48)]
  expect(dockBubble(head, bubble, view, toast, [], row)).toEqual({ top: 690 - bubble.height - 12, left: 1000 - bubble.width - 12, side: undefined })
  expect(dockBubble(head, bubble, view, toast, [], row, true).left).toBe(12)
  // Nothing is in the way, or no place is better: it stands where it always does.
  expect(dockBubble(head, bubble, view, toast, [], box(300, 0, 1000, 36))).toEqual(dockBubble(head, bubble, view, toast))
  expect(dockBubble(head, bubble, view, toast, [], box(0, 0, 1000, 800))).toEqual(dockBubble(head, bubble, view, toast))
  expect(dockBubble(null, bubble, phone, undefined, [], box(12, 0, 390, 36)).top).toBe(12)
})

test('placeBubble: not on the line that is said at the edge already, but on the usual side, else on another one that is free', () => {
  const [target, around, line] = [box(500, 600, 120, 40), box(200, 300, 420, 380), box(720, 400, 360, 60)]
  const card = { width: 240, height: 136 }
  const placed = (options: BubbleOptions) => { const { side, top, left } = placeBubble(target, card, view, { around, side: 'bottom', ...options }); return [side, top, left] }
  expect(placed({ usual: 'right' })).toEqual(['bottom', 592, 600])
  expect(placed({ usual: 'right', others: [line] })).toEqual(['right', 500, 732])
  expect(placed({ usual: 'right', others: [line, box(400, 740, 240, 200)] })).toEqual(['top', 52, 600])
  // Nowhere is room: it stays beside its target, as it would without the line.
  expect(placed({ usual: 'right', others: [box(0, 0, 1000, 800)] })).toEqual(['bottom', 592, 600])
  // The line is somewhere else.
  expect(placed({ usual: 'right', others: [box(728, 20, 300, 60)] })).toEqual(['bottom', 592, 600])
})

test('ringOf: outside the target, and whole at the edge of the screen', () => {
  expect(ringOf(box(100, 100, 50, 20), 2, view)).toEqual(box(98, 98, 54, 24))
  expect(ringOf(box(0, 0, 1000, 50), 2, view)).toEqual(box(2, 2, 996, 50))
  // Out of sight it keeps its size, or it would come back as a line.
  expect(ringOf(box(-90, 100, 50, 20), 2, view)).toEqual(box(-92, 98, 54, 24))
})

test('ringRadius: beside the corners of a pill, a button, a row and a look without corners', () => {
  const all = (radius: number) => [radius, radius, radius, radius] as const
  expect([ringRadius(all(22), 2, 6), ringRadius(all(0), 2, 6), ringRadius(all(0), 2, 0)]).toEqual(['24px 24px 24px 24px', '2px 2px 2px 2px', '0px 0px 0px 0px'])
  expect(ringRadius([0, 0, 20, 20], 2, 6)).toBe('2px 2px 22px 22px')
})

test('sharedCorners: rows take the corners of the card they fill, and only those', () => {
  const none = [0, 0, 0, 0] as const
  const round = [20, 20, 20, 20] as const
  const card = box(100, 50, 400, 300)
  expect(sharedCorners(box(140, 51, 398, 259), none, card, round)).toEqual([0, 0, 19, 19]) // the rows under a head
  expect(sharedCorners(box(140, 51, 398, 40), none, card, round)).toEqual(none) // one in the middle
  expect(sharedCorners(box(107, 51, 398, 40), none, card, round)).toEqual([13, 13, 0, 0]) // the first one, under a little air
  expect(sharedCorners(box(100, 50, 400, 300), [6, 6, 6, 6], card, round)).toEqual([6, 6, 6, 6]) // it has its own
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
