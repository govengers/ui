// focus: where it goes when the element that had it is gone (jsdom has no layout: every element counts as drawn).
import { beforeEach, describe, expect, test } from 'bun:test'
import { createApp, h, nextTick, ref } from 'vue'
import { firstStop, goOnAt, handFocusOn, rememberFocus, stillWaiting, useKeptFocus } from './focus'

const at = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!
const active = (): string => (document.activeElement as HTMLElement).id || document.activeElement!.tagName
/** Lets a MutationObserver report. */
const seen = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  document.body.innerHTML = `
    <main id="main">
      <button id="new">New invoice</button>
      <ul id="list">
        ${[1, 2, 3].map((n) => `<li id="row${n}"><a href="#${n}" id="open${n}">Invoice ${n}</a><button id="delete${n}">Delete</button></li>`).join('')}
      </ul>
    </main>`
})

describe('the page under the focus', () => {
  const sees = (element: HTMLElement, top: number, bottom: number): void => void (element.getBoundingClientRect = () => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top }) as DOMRect)
  /** What the browser was told when the focus went from a button that is gone to the one in its place. */
  const told = (): unknown => {
    at('#new').focus()
    const back = rememberFocus()
    const next = at('#new').cloneNode(true) as HTMLElement
    sees(next, 700, 740)
    let said: unknown
    const focus = next.focus.bind(next)
    next.focus = (options) => { said = options?.preventScroll; focus(options) }
    at('#new').replaceWith(next)
    back()
    expect(document.activeElement).toBe(next)
    return said
  }
  test('stands still for what stays at the foot of a pane, and goes to what is out of sight or scrolls along', () => {
    const [pane, foot] = [document.createElement('div'), document.createElement('footer')]
    pane.style.overflowY = 'auto'
    foot.style.position = 'sticky'
    sees(pane, 0, 760)
    pane.append(foot)
    at('#main').prepend(pane)
    foot.append(at('#new'))
    Object.defineProperty(document.documentElement, 'clientHeight', { value: 800, configurable: true })
    expect(told()).toBe(true)
    // Behind the lower edge of the pane, and in no bar at all.
    sees(pane, 0, 600)
    expect(told()).toBe(false)
    sees(pane, 0, 760)
    foot.style.position = ''
    expect(told()).toBe(false)
    delete (document.documentElement as unknown as Record<string, unknown>)['clientHeight']
  })
})

describe('the element that held the focus', () => {
  test('is still there: it gets the focus back', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#delete2').blur()
    back()
    expect(active()).toBe('delete2')
  })
  test('went with its row: the same control of the next row', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#row2').remove()
    back()
    expect(active()).toBe('delete3')
  })
  test('went with the last row: the row before', () => {
    at('#delete3').focus()
    const back = rememberFocus()
    at('#row3').remove()
    back()
    expect(active()).toBe('delete2')
  })
  test('on a touch screen it passes over a text field, whose keyboard nobody asked for', () => {
    const real = globalThis.matchMedia
    globalThis.matchMedia = ((query: string) => ({ ...real(query), matches: query === '(pointer: coarse)' })) as typeof matchMedia
    try {
      at('#main').insertAdjacentHTML('beforeend', '<div id="foot"><button id="send">Send</button><input id="wish"><button id="more">More</button></div>')
      at('#send').focus()
      const back = rememberFocus()
      at('#send').remove()
      back()
      expect(active()).toBe('more')
    } finally {
      globalThis.matchMedia = real
    }
  })
  test('went with several rows: the nearest that is left', () => {
    at('#delete1').focus()
    const back = rememberFocus()
    at('#row1').remove()
    at('#row2').remove()
    back()
    expect(active()).toBe('delete3')
  })
  test('went alone: what stands beside it in the same row', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#delete2').remove()
    back()
    expect(active()).toBe('open2')
  })
  test('went with the whole list, and something else stands in its place: that', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#new').remove()
    at('#list').outerHTML = '<p>No invoices</p><button id="first">Write the first invoice</button>'
    back()
    expect(active()).toBe('first')
  })
  test('the list became an empty state: that one, not what stands above it', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#list').outerHTML = '<p>No invoices</p><div><a href="#x" id="learn">How it works</a><button id="first">Write the first invoice</button></div>'
    back()
    expect(active()).toBe('learn')
  })
  test('also while the list still stands there on its way out', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#list').setAttribute('inert', '')
    at('#list').insertAdjacentHTML('afterend', '<div><button id="first">Write the first invoice</button></div><button id="more">More</button>')
    back()
    expect(active()).toBe('first')
  })
  test('the next row has other controls: the one that does the same', () => {
    at('#row1').innerHTML = '<button id="gone" data-action="removeFile">Remove</button>'
    at('#row2').innerHTML = '<button id="retry" data-action="uploadFile">Try again</button><button id="same" data-action="removeFile">Remove</button>'
    at('#gone').focus()
    const back = rememberFocus()
    at('#row1').remove()
    back()
    expect(active()).toBe('same')
  })
  test('stays and takes no focus any more, a link that lost its address: what stands beside it', () => {
    at('#open2').focus()
    const back = rememberFocus()
    at('#open2').removeAttribute('href')
    at('#open2').blur()
    back()
    expect(active()).toBe('delete2')
  })
  test('went with everything: the main part, focusable only while it holds the focus', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#main').replaceChildren()
    back()
    expect(active()).toBe('main')
    expect(at('#main').tabIndex).toBe(-1)
    at('#main').blur()
    expect(at('#main').hasAttribute('tabindex')).toBe(false)
  })
  test('went with its whole page: the main part of the next one, not the link before it', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    document.body.innerHTML = '<a href="#next">Skip to content</a><main id="next"><button id="other">Print</button></main>'
    back()
    expect(active()).toBe('next')
  })
  test('nor on a heading that nobody sees, which stands before the main part', () => {
    document.body.insertAdjacentHTML('afterbegin', '<h1 id="hidden" inert>Invoices</h1>')
    at('#delete2').focus()
    const back = rememberFocus()
    at('#main').innerHTML = '<p>Nothing here</p>'
    back()
    expect([active(), at('#hidden').hasAttribute('tabindex')]).toEqual(['main', false])
  })
  test('is disabled now, or in a part on its way out: it counts as gone', () => {
    at('#delete2').focus()
    const disabled = rememberFocus()
    ;(at('#delete2') as HTMLButtonElement).disabled = true
    disabled()
    expect(active()).toBe('open2')
    ;(at('#delete2') as HTMLButtonElement).disabled = false
    at('#delete1').focus()
    const inert = rememberFocus()
    at('#row1').setAttribute('inert', '')
    inert()
    expect(active()).toBe('delete2')
  })
  test('is still there, but the person is elsewhere by now: that stays', () => {
    at('#delete2').focus()
    const back = rememberFocus()
    at('#open1').focus()
    back()
    expect(active()).toBe('open1')
  })
  test('never held it: nothing moves', () => {
    ;(document.activeElement as HTMLElement).blur?.()
    rememberFocus()()
    expect(active()).toBe('BODY')
  })
})

describe('an element that goes a moment after it got the focus back (the push of a delete)', () => {
  test('hands it to the next row', async () => {
    at('#delete2').focus()
    rememberFocus()()
    expect(active()).toBe('delete2')
    at('#row2').remove()
    await seen()
    expect(active()).toBe('delete3')
  })
  test('also when it is only turned off or hidden then', async () => {
    for (const change of [(button: HTMLElement) => (button as HTMLButtonElement).disabled = true, (button: HTMLElement) => button.parentElement!.setAttribute('inert', '')]) {
      at('#delete1').focus()
      const back = rememberFocus()
      back()
      change(at('#delete1'))
      await seen()
      expect(active()).toBe(at('#row1').hasAttribute('inert') ? 'delete2' : 'open1')
      ;(at('#delete1') as HTMLButtonElement).disabled = false
    }
  })
  test('also when a class or a style hides what it stands in (v-show)', async () => {
    at('#delete1').focus()
    rememberFocus()()
    for (const one of ['#open1', '#delete1']) at(one).checkVisibility = () => at('#row1').style.display !== 'none'
    at('#row1').style.display = 'none'
    await seen()
    expect(active()).toBe('delete2')
  })
  test('also when it is kept from a screen reader, and after a press on the icon in it', async () => {
    at('#delete1').innerHTML = '<svg><path id="path"></path></svg>'
    at('#delete1').focus()
    rememberFocus()()
    document.querySelector('#path')!.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    at('#row1').setAttribute('aria-hidden', 'true')
    await seen()
    expect(active()).toBe('delete2')
  })
  test('hands on nothing once the person is elsewhere', async () => {
    at('#delete2').focus()
    rememberFocus()()
    at('#open1').focus()
    at('#open1').blur()
    at('#row2').remove()
    await seen()
    expect(active()).toBe('BODY')
  })
  test('hands on nothing after a press on the page', async () => {
    at('#delete2').focus()
    rememberFocus()()
    at('#main').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    at('#row2').remove()
    await seen()
    expect(active()).toBe('BODY')
  })
  test('hands on nothing that the card of a tour holds: on the way to its next target it takes the focus along itself', async () => {
    document.body.innerHTML = '<div id="app"><a id="skip" href="#main">Skip to content</a><main id="main"></main></div><div class="ui-spotlight"><div id="card" tabindex="-1"><button id="next">Next</button></div></div>'
    for (const held of ['card', 'next']) {
      at(`#${held}`).focus()
      rememberFocus()()
      at('#card').setAttribute('inert', '')
      await seen()
      expect(active()).toBe(held)
      at('#card').removeAttribute('inert')
    }
  })
  test('hands on nothing of a dialog that closes: that one knows where it was opened from, and a key opened it from nowhere', async () => {
    document.body.innerHTML = '<div id="app"><a id="skip" href="#main">Skip to content</a><main id="main"></main></div><dialog id="dialog" open><button id="start">Start</button></dialog>'
    at('#start').focus()
    const later = rememberFocus()
    later()
    at('#dialog').removeAttribute('open')
    at('#start').blur()
    await seen()
    expect(active()).toBe('BODY')
    // Nor when the answer comes after it has closed.
    later()
    expect(active()).toBe('BODY')
  })
  test('hands on nothing to another page, which says itself where one begins', async () => {
    const before = location.pathname
    at('#delete2').focus()
    rememberFocus()()
    history.replaceState(null, '', '/elsewhere')
    at('#row2').remove()
    await seen()
    expect(active()).toBe('BODY')
    history.replaceState(null, '', before)
  })
})

describe('a piece that takes its own control away', () => {
  /** Retry goes when `failed` does; a link stays beside it. */
  function piece(to?: () => HTMLElement | null) {
    const failed = ref(true)
    const app = createApp({
      setup() {
        const box = ref<HTMLElement | null>(null)
        useKeptFocus(box, to)
        return () => h('section', { ref: box, id: 'piece' }, [failed.value ? h('button', { id: 'retry' }, 'Retry') : null, h('a', { id: 'all', href: '#all' }, 'All')])
      },
    })
    app.mount(at('#main'))
    return { app, succeed: async () => { failed.value = false; await nextTick(); await nextTick() } }
  }
  test('takes the focus itself, and only as long as it holds it', async () => {
    const { app, succeed } = piece()
    at('#retry').focus()
    await succeed()
    expect(active()).toBe('piece')
    at('#all').focus()
    expect(at('#piece').hasAttribute('tabindex')).toBe(false)
    app.unmount()
  })
  test('also when its control stays there and is only turned off, and what it names cannot be reached', async () => {
    const off = ref(false)
    const app = createApp({
      setup() {
        const box = ref<HTMLElement | null>(null)
        useKeptFocus(box, () => at('#gone'))
        return () => h('section', { ref: box, id: 'piece' }, [h('button', { id: 'retry', disabled: off.value }, 'Retry'), h('a', { id: 'gone', href: '#', inert: true }, 'All')])
      },
    })
    app.mount(at('#main'))
    at('#retry').focus()
    off.value = true
    await nextTick()
    await nextTick()
    expect(active()).toBe('piece')
    app.unmount()
  })
  test('also when it stays and is no link any more', async () => {
    const to = ref<string | undefined>('#again')
    const app = createApp({
      setup() {
        const box = ref<HTMLElement | null>(null)
        useKeptFocus(box)
        return () => h('section', { ref: box, id: 'piece' }, h('a', { id: 'retry', href: to.value }, 'Retry'))
      },
    })
    app.mount(at('#main'))
    at('#retry').focus()
    to.value = undefined
    await nextTick()
    await nextTick()
    expect(active()).toBe('piece')
    app.unmount()
  })
  test('or gives it to what it names', async () => {
    const { app, succeed } = piece(() => at('#all'))
    at('#retry').focus()
    await succeed()
    expect(active()).toBe('all')
    app.unmount()
  })
  test('leaves a person alone who is elsewhere', async () => {
    const { app, succeed } = piece()
    at('#all').focus()
    await succeed()
    expect(active()).toBe('all')
    app.unmount()
  })
})

describe('a part that takes itself away', () => {
  test('hands the focus on when it held it, and only then', () => {
    at('#new').focus()
    expect(handFocusOn(at('#list'))).toBeUndefined()
    at('#open1').focus()
    const go = handFocusOn(at('#row1'))!
    at('#row1').remove()
    go()
    expect(active()).toBe('open2')
  })
  test('hands it to what stands in its place now', () => {
    at('#open2').focus()
    const go = handFocusOn(at('#list'))!
    at('#list').outerHTML = '<p id="none">Nothing left <button id="write">Write one</button></p>'
    go()
    expect(active()).toBe('write')
  })
  test('rows without a control take it themselves, not a button of something else', () => {
    at('#main').insertAdjacentHTML('beforeend', '<button id="other">Withdraw</button>')
    at('#open2').focus()
    const go = handFocusOn(at('#list'))!
    at('#list').outerHTML = '<table id="rows"><tbody><tr><td>2026-0417</td></tr></tbody></table>'
    go()
    expect([active(), at('#rows').tabIndex]).toEqual(['rows', -1])
  })
  test('a placeholder in its place has nothing to take it: the box around it does, not what follows', () => {
    at('#list').insertAdjacentHTML('afterend', '<button id="other">Delete account</button>')
    at('#open2').focus()
    const go = handFocusOn(at('#list'))!
    at('#list').outerHTML = '<div id="wait" aria-hidden="true"><span></span></div>'
    go()
    expect(active()).toBe('main')
  })
  test('a part that is only folded away with nothing after it hands it to what stands before', () => {
    at('#main').insertAdjacentHTML('beforeend', '<div id="last"><button id="shut">Close</button></div>')
    at('#shut').focus()
    const go = handFocusOn(at('#last'))!
    at('#shut').setAttribute('inert', '')
    at('#shut').blur()
    go()
    expect(active()).toBe('open1')
  })
  test('a part that is only folded away hands it to what follows', () => {
    at('#open2').focus()
    const go = handFocusOn(at('#row2'))!
    at('#row2').setAttribute('inert', '')
    go()
    expect(active()).toBe('open3')
  })
})

describe('goOnAt', () => {
  test('the first control in it; a row without one takes the focus while it holds it', () => {
    expect([goOnAt(at('#row2')), active()]).toEqual([true, 'open2'])
    at('#row3').replaceChildren('Invoice 3')
    expect([goOnAt(at('#row3')), active(), at('#row3').tabIndex]).toEqual([true, 'row3', -1])
    at('#row3').blur()
    expect(at('#row3').hasAttribute('tabindex')).toBe(false)
    expect(goOnAt(null)).toBe(false)
  })
  test('says that nothing moved when the place cannot be reached, and leaves out what the Tab key does', () => {
    at('#new').focus()
    at('#row2').setAttribute('inert', '')
    expect([goOnAt(at('#row2')), active(), at('#row2').hasAttribute('tabindex')]).toEqual([false, 'new', false])
    at('#row3').innerHTML = '<button id="less" tabindex="-1">Less</button><input id="number">'
    expect([goOnAt(at('#row3')), active()]).toEqual([true, 'number'])
  })
})

describe('an answer that took a while', () => {
  const answer = (): (() => boolean) => {
    at('#main').innerHTML = '<input id="iban"><button id="send">Send</button><input id="search">'
    at('#send').focus()
    return stillWaiting()
  }
  const type = (selector: string): void => void at(selector).dispatchEvent(new Event('input', { bubbles: true }))
  test('may take the focus while it is where it was, or lost with what had it', () => {
    expect(answer()()).toBe(true)
    const still = answer()
    at('#send').remove()
    expect([active(), still()]).toEqual(['BODY', true])
  })
  test('leaves somebody alone who has gone on, also when a press beside the field put the focus on nothing', () => {
    const still = answer()
    at('#search').focus()
    expect(still()).toBe(false)
    const later = answer()
    at('#search').focus()
    type('#search')
    at('#search').blur()
    expect([active(), later()]).toEqual(['BODY', false])
  })
  test('tells a button that is off while the call runs from one that is gone: from the first somebody has gone on', () => {
    const still = answer()
    ;(at('#send') as HTMLButtonElement).disabled = true
    at('#search').focus()
    expect(still()).toBe(false)
    ;(at('#send') as HTMLButtonElement).disabled = false
    const moved = answer()
    at('#send').remove()
    at('#search').focus()
    expect(moved()).toBe(true)
  })
})

test('what lies out of sight in a part that scrolls does not get the first focus', () => {
  at('#main').innerHTML = '<div id="body" style="overflow: auto"><input id="far"></div><button id="save">Save</button>'
  const place = (selector: string, top: number, bottom: number): void => void (at(selector).getBoundingClientRect = () => ({ top, bottom }) as DOMRect)
  place('#main', 0, 600)
  place('#body', 60, 500)
  // Behind the foot: inside the panel, outside the part that scrolls.
  place('#far', 520, 560)
  expect(firstStop(at('#main'))).toBeUndefined()
  place('#far', 100, 140)
  expect(firstStop(at('#main'))?.id).toBe('far')
})

test('what opens begins at a field, not at a button that the Tab key leaves out', () => {
  at('#main').innerHTML = '<button id="close" data-modal-close>Close</button><button id="less" tabindex="-1">Less</button><input id="number"><button id="more" tabindex="-1">More</button>'
  expect(firstStop(at('#main'))?.id).toBe('number')
})
