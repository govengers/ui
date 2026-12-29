// place (D51, D90): every branch on fake boxes in a 1000 by 800 viewport, 4 px to the anchor, 8 px to the screen's edge.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test'
import { follow, place, type PlaceOptions } from './place'

const root = document.documentElement
beforeAll(() => {
  Object.defineProperty(root, 'clientWidth', { value: 1000, configurable: true })
  Object.defineProperty(root, 'clientHeight', { value: 800, configurable: true })
})
afterAll(() => {
  delete (root as unknown as Record<string, unknown>)['clientWidth']
  delete (root as unknown as Record<string, unknown>)['clientHeight']
})

type Rect = { left: number; top: number; width: number; height: number }
function fake(box: Rect, style = ''): HTMLElement {
  const node = document.createElement('div')
  node.setAttribute('style', style)
  // The rect a panel has while it opens: scaled to 96%, which must not reach the placement.
  node.getBoundingClientRect = () => ({ ...box, right: box.left + box.width, bottom: box.top + box.height, x: box.left, y: box.top, toJSON: () => box })
  document.body.append(node)
  return node
}
function panelOf(width: number, height: number): HTMLElement {
  const node = fake({ left: 0, top: 0, width: width * 0.96, height: height * 0.96 })
  Object.defineProperty(node, 'offsetWidth', { value: width })
  Object.defineProperty(node, 'offsetHeight', { value: height })
  return node
}

function where(node: HTMLElement) {
  const { style, dataset } = node
  return { side: dataset['placement'], top: style.top, left: style.left, room: style.maxHeight, origin: `${style.getPropertyValue('--ui-origin-x')} ${style.getPropertyValue('--ui-origin-y')}` }
}
function run(anchor: Rect, [width, height]: [number, number], options: PlaceOptions = {}, style = '') {
  const node = panelOf(width, height)
  place(fake(anchor, style), node, options)
  return where(node)
}

describe('above and below', () => {
  test('auto: below when it fits, growing out of the middle of its anchor', () => {
    expect(run({ left: 100, top: 100, width: 80, height: 40 }, [200, 100])).toEqual({ side: 'bottom', top: '144px', left: '100px', room: '648px', origin: '40px 0%' })
  })
  test('auto: above when only that fits', () => {
    expect(run({ left: 100, top: 700, width: 80, height: 40 }, [200, 100])).toEqual({ side: 'top', top: '596px', left: '100px', room: '688px', origin: '40px 100%' })
  })
  test('auto: the roomier side when neither fits, the panel capped to its room', () => {
    expect(run({ left: 100, top: 300, width: 80, height: 40 }, [200, 600])).toMatchObject({ side: 'bottom', top: '344px', room: '448px' })
    expect(run({ left: 100, top: 500, width: 80, height: 40 }, [200, 600])).toMatchObject({ side: 'top', top: '8px', room: '488px' })
  })
  test('bottom and top are kept while the panel fits there or can be worked in, and given up where nobody would see it', () => {
    const low = { left: 100, top: 750, width: 80, height: 40 }
    // Auto would take the other side, which has more room.
    expect(run({ left: 100, top: 500, width: 80, height: 40 }, [200, 240], { placement: 'bottom' }).side).toBe('bottom')
    expect(run({ left: 100, top: 480, width: 80, height: 40 }, [200, 700], { placement: 'bottom' })).toMatchObject({ side: 'bottom', room: '268px' })
    expect(run({ left: 100, top: 280, width: 80, height: 40 }, [200, 700], { placement: 'top' })).toMatchObject({ side: 'top', room: '268px' })
    expect(run(low, [200, 100], { placement: 'bottom' })).toMatchObject({ side: 'top', top: '646px' })
    expect(run({ left: 100, top: 10, width: 80, height: 40 }, [200, 100], { placement: 'top' }).side).toBe('bottom')
  })
  test('placed a second time it is measured anew, so it never lies over its anchor; at a pointer beside the edge it keeps its distance', () => {
    const panel = fake({ left: 0, top: 0, width: 200, height: 600 })
    Object.defineProperty(panel, 'offsetWidth', { value: 200 })
    Object.defineProperty(panel, 'offsetHeight', { get: () => Math.min(600, parseFloat(panel.style.maxHeight || 'Infinity')) })
    place(fake({ left: 100, top: 400, width: 80, height: 40 }), panel)
    expect(where(panel)).toMatchObject({ side: 'top', top: '8px', room: '388px' })
    place(fake({ left: 100, top: 500, width: 80, height: 40 }), panel)
    expect(where(panel)).toMatchObject({ side: 'top', top: '8px', room: '488px' })
    expect(run({ left: 100, top: 2, width: 0, height: 0 }, [200, 100], { gap: 0 })).toMatchObject({ side: 'bottom', top: '8px' })
  })
  test('the edges or the middles line up; matchWidth sets the least width', () => {
    const anchor = { left: 500, top: 100, width: 80, height: 40 }
    expect(run(anchor, [200, 100], { align: 'start' }).left).toBe('500px')
    expect(run(anchor, [200, 100], { align: 'center' }).left).toBe('440px')
    expect(run(anchor, [200, 100], { align: 'end' }).left).toBe('380px')
    const node = panelOf(80, 40)
    place(fake(anchor), node, { matchWidth: true })
    expect(node.style.minWidth).toBe('80px')
    place(fake({ left: 100, top: 100, width: 80, height: 40 }), node, { matchWidth: false })
    expect(node.style.minWidth).toBe('')
  })
  test('right to left the start is the right edge', () => {
    const anchor = { left: 500, top: 100, width: 80, height: 40 }
    expect(run(anchor, [200, 100], { align: 'start' }, 'direction: rtl').left).toBe('380px')
    expect(run(anchor, [200, 100], { align: 'end' }, 'direction: rtl').left).toBe('500px')
    expect(run(anchor, [200, 100], { align: 'center' }, 'direction: rtl').left).toBe('440px')
  })
})

describe('near every edge of the screen a panel keeps 8 px and still points at its anchor', () => {
  const dot = 24
  const cases: [string, Rect, Record<string, string>][] = [
    ['top left', { left: 0, top: 0, width: dot, height: dot }, { side: 'bottom', top: '28px', left: '8px', origin: '4px 0%' }],
    ['top right', { left: 976, top: 0, width: dot, height: dot }, { side: 'bottom', top: '28px', left: '792px', origin: '196px 0%' }],
    ['bottom left', { left: 0, top: 776, width: dot, height: dot }, { side: 'top', top: '672px', left: '8px', origin: '4px 100%' }],
    ['bottom right', { left: 976, top: 776, width: dot, height: dot }, { side: 'top', top: '672px', left: '792px', origin: '196px 100%' }],
  ]
  for (const [name, anchor, expected] of cases) test(name, () => expect(run(anchor, [200, 100])).toMatchObject(expected))

  test('a panel wider than the screen starts at its edge', () => {
    expect(run({ left: 500, top: 100, width: 80, height: 40 }, [1200, 100]).left).toBe('8px')
  })
  test('an anchor that hangs over the side of the screen keeps the origin on the panel', () => {
    expect(run({ left: -100, top: 100, width: 60, height: 40 }, [200, 100])).toMatchObject({ left: '8px', origin: '0px 0%' })
  })
})

describe('a place without an element', () => {
  test('a panel at the pointer opens towards the room', () => {
    const at = (left: number, top: number) => {
      const node = panelOf(200, 100)
      place({ left, top, width: 0, height: 0 }, node, { gap: 0 })
      return where(node)
    }
    expect(at(300, 200)).toMatchObject({ side: 'bottom', left: '300px', top: '200px', origin: '0px 0%' })
    expect(at(990, 790)).toMatchObject({ side: 'top', left: '792px', top: '690px', origin: '198px 100%' })
  })
})

describe('the visual viewport', () => {
  const view = (value: { offsetTop: number; height: number; scale: number }): void => {
    Object.defineProperty(window, 'visualViewport', { value, configurable: true })
  }
  afterEach(() => {
    delete (window as unknown as Record<string, unknown>)['visualViewport']
  })
  const anchor = { left: 100, top: 300, width: 80, height: 40 }

  test('an on-screen keyboard takes its height from the room below', () => {
    view({ offsetTop: 0, height: 500, scale: 1 })
    expect(run(anchor, [200, 100])).toMatchObject({ side: 'bottom', top: '344px', room: '148px' })
    // 200 px fit below in the page, not above the keyboard.
    expect(run(anchor, [200, 200])).toMatchObject({ side: 'top', top: '96px', room: '288px' })
  })
  test('a visual viewport moved down takes its offset from the room above', () => {
    view({ offsetTop: 200, height: 400, scale: 1 })
    expect(run(anchor, [200, 80], { placement: 'top' }).room).toBe('88px')
    expect(run(anchor, [200, 300]).room).toBe('248px')
  })
  test('a zoomed page keeps the layout viewport', () => {
    view({ offsetTop: 200, height: 400, scale: 2 })
    expect(run(anchor, [200, 100]).room).toBe('448px')
  })
  test('no room is 0, never negative', () => {
    view({ offsetTop: 290, height: 40, scale: 1 })
    expect(run(anchor, [200, 100]).room).toBe('0px')
  })
  test('beside its anchor it stays inside it too', () => {
    view({ offsetTop: 0, height: 320, scale: 1 })
    expect(run(anchor, [80, 24], { placement: 'end', align: 'center' }).top).toBe('288px')
    view({ offsetTop: 400, height: 300, scale: 1 })
    expect(run(anchor, [80, 24], { placement: 'end', align: 'center' }).top).toBe('408px')
  })
})

test('a given height chooses the side, the panel\'s own height where it stands', () => {
  const anchor = { left: 100, top: 600, width: 80, height: 40 }
  expect(run(anchor, [200, 50]).side).toBe('bottom')
  expect(run(anchor, [200, 50], { height: 300 })).toMatchObject({ side: 'top', top: '546px' })
})

describe('no room to work in on either side', () => {
  const middle = { left: 100, top: 400, width: 80, height: 40 }
  const low = (height: number): void => { Object.defineProperty(root, 'clientHeight', { value: height, configurable: true }) }
  afterEach(() => low(800))
  test('it lies over its anchor and has the whole screen, if it may; it still points at it', () => {
    low(500)
    const flat = { left: 100, top: 220, width: 80, height: 40 }
    expect(run(flat, [200, 400], { cover: true })).toEqual({ side: 'over', top: '92px', left: '100px', room: '484px', origin: '40px 148px' })
    expect(run(flat, [200, 900], { cover: true })).toMatchObject({ side: 'over', top: '8px', room: '484px' })
    expect(run(flat, [200, 400])).toMatchObject({ side: 'bottom', room: '228px' })
  })
  test('a calendar is read as a whole: where it fits on no side it lies over its field, with room to scroll beside it or not', () => {
    expect(run(middle, [200, 700], { cover: true, whole: true }).side).toBe('over')
    expect(run(middle, [200, 100], { cover: true, whole: true }).side).toBe('bottom')
  })
  test('16rem are room enough: it scrolls there, and with larger text that is more', () => {
    expect(run(middle, [200, 700], { cover: true })).toMatchObject({ side: 'top', room: '388px' })
    root.style.fontSize = '32px'
    expect(run(middle, [200, 700], { cover: true }).side).toBe('over')
    root.style.fontSize = ''
  })
})

test('its anchor scrolled away: it stays in the screen, no higher than that', () => {
  expect(run({ left: 100, top: -400, width: 80, height: 40 }, [200, 300], { placement: 'bottom' })).toMatchObject({ top: '8px', room: '784px' })
  expect(run({ left: 100, top: 1200, width: 80, height: 40 }, [200, 300], { placement: 'top' })).toMatchObject({ top: '492px', room: '784px' })
})

test('as wide as its anchor, but never wider than the screen', () => {
  const node = panelOf(200, 100)
  place(fake({ left: 0, top: 100, width: 1000, height: 40 }), node, { matchWidth: true })
  expect(node.style.minWidth).toBe('984px')
})

describe('beside its anchor', () => {
  const small: [number, number] = [80, 24]
  test('at the inline end, centred on it or with the upper edges in line (a submenu)', () => {
    expect(run({ left: 10, top: 100, width: 44, height: 44 }, small, { placement: 'end', align: 'center' })).toMatchObject({ side: 'end', top: '110px', left: '58px', origin: '0% 12px' })
    expect(run({ left: 10, top: 100, width: 44, height: 44 }, [160, 200], { placement: 'end', align: 'start' })).toMatchObject({ top: '100px', origin: '0% 22px' })
  })
  test('right to left the inline end is the left side', () => {
    expect(run({ left: 900, top: 100, width: 44, height: 44 }, small, { placement: 'end', align: 'center' }, 'direction: rtl')).toMatchObject({ side: 'end', left: '816px', origin: '100% 12px' })
  })
  test('without room it takes the other side instead of covering its anchor', () => {
    expect(run({ left: 940, top: 100, width: 44, height: 44 }, small, { placement: 'end' })).toMatchObject({ side: 'start', left: '856px' })
    expect(run({ left: 10, top: 100, width: 44, height: 44 }, small, { placement: 'end' }, 'direction: rtl')).toMatchObject({ side: 'start', left: '58px' })
    expect(run({ left: 10, top: 100, width: 44, height: 44 }, small, { placement: 'start' })).toMatchObject({ side: 'end', left: '58px' })
  })
  test('where neither side has room it goes below or above, and covers its anchor on no phone', () => {
    expect(run({ left: 400, top: 100, width: 200, height: 40 }, [500, 200], { placement: 'end' })).toMatchObject({ side: 'bottom', top: '144px' })
    expect(run({ left: 400, top: 700, width: 200, height: 40 }, [500, 200], { placement: 'start' })).toMatchObject({ side: 'top', top: '496px' })
  })
})

test('a display: contents anchor is looked through to its first element with a box', () => {
  const wrapper = fake({ left: 0, top: 0, width: 0, height: 0 }, 'display: contents')
  wrapper.append(fake({ left: 100, top: 100, width: 80, height: 40 }))
  const panel = panelOf(200, 100)
  place(wrapper, panel)
  expect([panel.style.top, panel.style.left]).toEqual(['144px', '100px'])
  // One that is not shown has no place to stand at.
  wrapper.prepend(fake({ left: 0, top: 0, width: 0, height: 0 }, 'display: none'))
  place(wrapper, panel)
  expect([panel.style.top, panel.style.left]).toEqual(['144px', '100px'])
})

test('a place in an element lines up in the direction of that element', () => {
  const panel = panelOf(200, 100)
  const within = fake({ left: 0, top: 0, width: 800, height: 400 }, 'direction: rtl')
  place({ left: 500, top: 100, width: 80, height: 40, within }, panel)
  expect(panel.style.left).toBe('380px')
})

describe('follow', () => {
  let clip: (seen: boolean) => void = () => undefined
  let watching = 0
  beforeEach(() => {
    watching = 0
    ;(globalThis as Record<string, unknown>)['IntersectionObserver'] = class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) { clip = (seen) => callback([{ isIntersecting: seen }]) }
      observe() { watching++ }
      unobserve() { watching-- }
      disconnect() { watching = 0 }
    }
  })
  afterEach(() => {
    delete (globalThis as Record<string, unknown>)['IntersectionObserver']
  })
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  test('places at once and again as the anchor moves, until it is stopped', async () => {
    const box = { left: 100, top: 100, width: 80, height: 40 }
    const anchor = fake(box)
    const panel = panelOf(200, 100)
    const stop = follow(() => anchor, panel, () => ({}), () => undefined)
    expect(panel.style.left).toBe('100px')
    anchor.getBoundingClientRect = () => ({ ...box, left: 300, right: 380, bottom: 140, x: 300, y: 100, toJSON: () => box })
    await wait(50)
    expect(panel.style.left).toBe('300px')
    expect(watching).toBe(1)
    stop()
    expect(watching).toBe(0)
    anchor.getBoundingClientRect = () => ({ ...box, right: 180, bottom: 140, x: 100, y: 100, toJSON: () => box })
    await wait(50)
    expect(panel.style.left).toBe('300px')
  })

  test('a popover that closes fades where it stood, wherever its anchor goes meanwhile', async () => {
    const box = { left: 100, top: 100, width: 80, height: 40 }
    const anchor = fake(box)
    const panel = panelOf(200, 100)
    follow(() => anchor, panel, () => ({}), () => undefined)
    panel.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' }))
    anchor.getBoundingClientRect = () => ({ ...box, left: 300, right: 380, bottom: 140, x: 300, y: 100, toJSON: () => box })
    await wait(50)
    expect(panel.style.left).toBe('100px')
    expect(watching).toBe(0)
  })

  test('the side stays when the content gets shorter or longer, and changes only where that leaves it no room', async () => {
    const box = { left: 100, top: 400, width: 80, height: 40 }
    const anchor = fake(box)
    let height = 380
    const panel = fake({ left: 0, top: 0, width: 200, height })
    Object.defineProperty(panel, 'offsetWidth', { value: 200 })
    // As the browser does it: never higher than the script allows.
    Object.defineProperty(panel, 'offsetHeight', { get: () => Math.min(height, parseFloat(panel.style.maxHeight || 'Infinity')) })
    const at = async (tall: number, top = box.top) => {
      height = tall
      anchor.getBoundingClientRect = () => ({ ...box, top, right: 180, bottom: top + 40, x: 100, y: top, toJSON: () => box })
      await wait(40)
      return [panel.dataset['placement'], panel.style.maxHeight]
    }
    // Left from the last time it was open, in a lower window.
    panel.style.maxHeight = '90px'
    const stop = follow(() => anchor, panel, () => ({ cover: true }), () => undefined)
    expect(panel.dataset['placement']).toBe('top')
    expect(await at(100)).toEqual(['top', '388px'])
    expect(await at(600)).toEqual(['top', '388px'])
    // Its anchor scrolls up: above there is no room left.
    expect(await at(600, 150)).toEqual(['bottom', '598px'])
    // Down again: below it still fits.
    expect(await at(100, 600)).toEqual(['bottom', '148px'])
    expect(await at(300, 600)).toEqual(['top', '588px'])
    stop()
  })

  test('over its anchor it gets no lower while a search in it leaves fewer rows, and does again without one', async () => {
    let height = 300
    const panel = fake({ left: 0, top: 0, width: 200, height })
    panel.innerHTML = '<input>'
    const field = panel.querySelector('input')!
    field.focus()
    Object.defineProperty(panel, 'offsetWidth', { value: 200 })
    Object.defineProperty(panel, 'offsetHeight', { get: () => Math.max(parseFloat(panel.style.minHeight || '0'), Math.min(height, parseFloat(panel.style.maxHeight || 'Infinity'))) })
    const at = async (top: number, text: string, tall: number) => {
      anchor.getBoundingClientRect = () => ({ left: 100, top, width: 80, height: 40, right: 180, bottom: top + 40, x: 100, y: top, toJSON: () => null })
      field.value = text
      height = tall
      await wait(40)
      return [panel.dataset['placement'], panel.style.top]
    }
    const anchor = fake({ left: 100, top: 600, width: 80, height: 40 })
    const stop = follow(() => anchor, panel, () => ({}), () => undefined)
    expect(await at(600, '', 300)).toEqual(['top', '296px'])
    expect(await at(600, 'st', 60)).toEqual(['top', '296px'])
    expect(await at(600, '', 60)).toEqual(['top', '536px'])
    expect(await at(600, '', 300)).toEqual(['top', '296px'])
    // Under its anchor the field stands still by itself.
    expect([...await at(200, 's', 40), panel.style.minHeight]).toEqual(['bottom', '244px', ''])
    stop()
  })

  test('a panel that just fits stays on its side', async () => {
    // 200 px below, more above.
    const anchor = fake({ left: 100, top: 548, width: 80, height: 40 })
    const panel = panelOf(200, 200)
    const stop = follow(() => anchor, panel, () => ({}), () => undefined)
    expect([panel.dataset['placement'], panel.style.maxHeight]).toEqual(['bottom', '200px'])
    await wait(60)
    expect(panel.dataset['placement']).toBe('bottom')
    stop()
  })

  test('one that just fits and then grows gets a side on which it fits, and nothing is written while nothing changes', async () => {
    const anchor = fake({ left: 100, top: 548, width: 80, height: 40 })
    let height = 200
    const panel = fake({ left: 0, top: 0, width: 200, height })
    Object.defineProperty(panel, 'offsetWidth', { value: 200 })
    Object.defineProperty(panel, 'offsetHeight', { get: () => Math.min(height, parseFloat(panel.style.maxHeight || 'Infinity')) })
    const stop = follow(() => anchor, panel, () => ({ whole: true }), () => undefined)
    expect([panel.dataset['placement'], panel.style.maxHeight]).toEqual(['bottom', '200px'])
    height = 300
    await wait(40)
    expect([panel.dataset['placement'], panel.style.maxHeight, panel.style.top]).toEqual(['top', '536px', '244px'])
    let written = 0
    const watch = new MutationObserver((records) => { written += records.length })
    watch.observe(panel, { attributes: true })
    await wait(40)
    watch.disconnect()
    expect(written).toBe(0)
    stop()
  })

  test('somebody writes in it and its anchor is gone: it stays, and moves up when the keyboard of a phone comes', async () => {
    let [anchor, lost]: [HTMLElement | null, number] = [fake({ left: 100, top: 600, width: 80, height: 40 }), 0]
    const panel = panelOf(200, 100)
    panel.innerHTML = '<input>'
    panel.querySelector('input')!.focus()
    const stop = follow(() => anchor, panel, () => ({}), () => lost++)
    await wait(40)
    expect(panel.style.top).toBe('644px')
    anchor.remove()
    anchor = null
    await wait(40)
    Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 0, height: 400, scale: 1 }, configurable: true })
    await wait(40)
    delete (window as unknown as Record<string, unknown>)['visualViewport']
    expect([parseFloat(panel.style.top) + 100 <= 392, panel.style.visibility, lost]).toEqual([true, '', 0])
    panel.querySelector('input')!.blur()
    await wait(40)
    expect(lost).toBe(1)
    stop()
  })

  test('over its anchor while the keyboard is up, beside it again when that has gone', async () => {
    const view = (height: number) => Object.defineProperty(window, 'visualViewport', { value: { offsetTop: 0, height, scale: 1 }, configurable: true })
    view(300)
    const panel = panelOf(200, 260)
    const anchor = fake({ left: 100, top: 130, width: 80, height: 40 })
    const stop = follow(() => anchor, panel, () => ({ cover: true }), () => undefined)
    await wait(40)
    expect(panel.dataset['placement']).toBe('over')
    view(800)
    await wait(40)
    delete (window as unknown as Record<string, unknown>)['visualViewport']
    expect(panel.dataset['placement']).toBe('bottom')
    stop()
  })

  test('an anchor scrolled out of its box hides the panel; back in time it shows again, else it is lost', async () => {
    let lost = 0
    const anchor = fake({ left: 100, top: 100, width: 80, height: 40 })
    const panel = panelOf(200, 100)
    const stop = follow(() => anchor, panel, () => ({}), () => lost++)
    await wait(40)
    clip(false)
    await wait(60)
    expect(panel.style.visibility).toBe('hidden')
    clip(true)
    await wait(60)
    expect([panel.style.visibility, lost]).toEqual(['', 0])
    clip(false)
    await wait(420)
    expect([panel.style.visibility, lost, watching]).toEqual(['', 1, 0])
    stop()
  })

  test('a place in an element goes with it, as the pointer in a row that scrolls out of its list', async () => {
    let lost = 0
    const row = fake({ left: 100, top: 100, width: 400, height: 40 })
    const panel = panelOf(200, 100)
    const stop = follow(() => ({ left: 120, top: 110, width: 0, height: 0, within: row }), panel, () => ({}), () => lost++)
    await wait(40)
    clip(false)
    await wait(420)
    expect(lost).toBe(1)
    stop()
  })

  test('an anchor that left the page is lost at once', async () => {
    let lost = 0
    const anchor = fake({ left: 100, top: 100, width: 80, height: 40 })
    const stop = follow(() => anchor, panelOf(200, 100), () => ({}), () => lost++)
    anchor.remove()
    await wait(60)
    expect(lost).toBe(1)
    stop()
  })

  test('a panel somebody types in stays, whatever happens to its anchor', async () => {
    let lost = 0
    const anchor = fake({ left: 100, top: 100, width: 80, height: 40 })
    const panel = panelOf(200, 100)
    const input = panel.appendChild(document.createElement('input'))
    input.focus()
    const stop = follow(() => anchor, panel, () => ({}), () => lost++)
    await wait(40)
    clip(false)
    await wait(420)
    expect([panel.style.visibility, lost]).toEqual(['', 0])
    // On to the button that sends it: that is no leaving.
    const button = panel.appendChild(document.createElement('button'))
    button.focus()
    await wait(420)
    expect([panel.style.visibility, lost]).toEqual(['', 0])
    button.blur()
    await wait(420)
    expect(lost).toBe(1)
    stop()
  })

  test('also when its place is no more, as a mention whose @ was deleted; without a field it closes at once', async () => {
    let lost = 0
    let there = true
    const anchor = fake({ left: 100, top: 100, width: 80, height: 40 })
    const panel = panelOf(200, 100)
    const input = panel.appendChild(document.createElement('input'))
    input.focus()
    const stop = follow(() => (there ? anchor : null), panel, () => ({}), () => lost++)
    await wait(40)
    there = false
    await wait(60)
    expect([panel.style.visibility, lost]).toEqual(['', 0])
    input.blur()
    await wait(60)
    expect(lost).toBe(1)
    stop()
  })
})
