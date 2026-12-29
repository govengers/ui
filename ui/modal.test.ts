// modal: what a modal does beside the platform, on the stand-in <dialog> of scripts/test/setup.ts
// (showModal and close work by the attribute, close fires at once, nothing is laid out). What only a
// browser can show (the way out, the top layer, the scrollbar) was looked at with shots/modules/modal.ts.
import { afterEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, KeepAlive, nextTick, ref, type Ref } from 'vue'
import { key, mount, settle, type Mounted } from '../scripts/test/mount'
import { modalUnder, topModal, topOpening, useModal, type ModalOptions } from './modal'

const page = document.documentElement
let views: Mounted[] = []
let closed = 0
afterEach(() => {
  for (const view of views) view.unmount()
  views = []
  closed = 0
})

/** A page with an opener and one modal, whose content is `inside`. */
function show(open: Ref<boolean>, options: ModalOptions = {}, inside: () => unknown = () => [h('button', { 'data-modal-close': '' }, 'X'), h('input', { name: 'title' }), h('button', 'Save')]) {
  const component = defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, open, { closed: () => closed++, ...options })
    return () => h('div', [h('button', { class: 'opener', onClick: () => (open.value = true) }, 'Open'), h('dialog', { ref: dialog, ...modal.bind.value }, inside() as never)])
  })
  const view = mount(component)
  views.push(view)
  const find = <Found extends HTMLElement>(selector: string): Found => view.root.querySelector<Found>(selector)!
  return { view, find, dialog: find<HTMLDialogElement>('dialog'), opener: find<HTMLButtonElement>('.opener') }
}
const press = (target: Element, detail = 1): MouseEvent => {
  for (const type of ['pointerdown', 'mousedown'] as const) target.dispatchEvent(type === 'pointerdown' ? new PointerEvent(type, { bubbles: true }) : new MouseEvent(type, { bubbles: true, cancelable: true, detail }))
  const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail })
  target.dispatchEvent(click)
  return click
}
/** Escape: the browser sends `cancel` and closes unless it is prevented. */
const escape = (dialog: HTMLDialogElement): void => {
  if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
}

describe('opening', () => {
  test('gives the focus to the first control that is not the X', async () => {
    const open = ref(false)
    const { opener, find } = show(open)
    opener.focus()
    press(opener)
    await settle(1)
    expect(document.activeElement).toBe(find('input'))
  })
  test('autofocus on an element that cannot take it changes nothing', async () => {
    const { find } = show(ref(true), {}, () => [h('button', { 'data-modal-close': '' }, 'X'), h('input', { name: 'off', autofocus: '', disabled: true }), h('dialog', h('input', { name: 'inner', autofocus: '' })), h('input', { name: 'title' })])
    await settle(1)
    expect(document.activeElement).toBe(find('input[name="title"]'))
  })
  test('autofocus on an element decides, whatever the browser makes of it', async () => {
    const proto = HTMLDialogElement.prototype
    const { showModal } = proto
    // What a browser does with it.
    proto.showModal = function () { showModal.call(this); (this.autofocus ? this : this.querySelector<HTMLElement>('[autofocus]'))?.focus() }
    try {
      const { find } = show(ref(true), {}, () => [h('input', { name: 'a' }), h('input', { name: 'b', autofocus: '' })])
      await settle(1)
      expect(document.activeElement).toBe(find('input[name="b"]'))
    } finally { proto.showModal = showModal }
  })
  test('open from the start works', async () => {
    const { dialog } = show(ref(true))
    await settle(1)
    expect([dialog.open, topModal.value === dialog]).toEqual([true, true])
  })
  test('inline it is no modal: open in the page, nothing locked, nothing closes it', async () => {
    const open = ref(false)
    const { dialog } = show(open, { inline: true })
    expect([dialog.open, topModal.value, page.style.overflow, dialog.getAttribute('closedby')]).toEqual([true, null, '', 'none'])
    press(dialog)
    await settle(1)
    expect(dialog.open).toBe(true)
  })
})

describe('one press acts once', () => {
  test('a double click on the opener opens it and leaves it open', async () => {
    const open = ref(false)
    const { opener, dialog } = show(open)
    press(opener)
    await settle(1)
    // The second half lands on what is under the pointer now: the ground.
    expect(press(dialog, 2).defaultPrevented).toBe(true)
    await settle(1)
    expect([dialog.open, closed]).toEqual([true, 0])
    press(dialog, 1)
    await settle(1)
    expect([dialog.open, closed]).toEqual([false, 1])
  })
  test('the second half of a double click presses no button of the panel', async () => {
    const open = ref(false)
    let saved = 0
    const { opener, find } = show(open, {}, () => h('button', { class: 'save', onClick: () => saved++ }, 'Save'))
    press(opener)
    await settle(1)
    press(find('.save'), 2)
    expect(saved).toBe(0)
    press(find('.save'), 1)
    press(find('.save'), 2)
    expect(saved).toBe(2)
  })
  test('the repeats of a held Enter do nothing in it, and nothing on the opener after it closed', async () => {
    const open = ref(false)
    const { opener, find } = show(open)
    press(opener)
    await settle(1)
    expect(key(find('input'), 'Enter', { repeat: true }).defaultPrevented).toBe(true)
    expect(key(find('input'), 'a').defaultPrevented).toBe(false)
    expect(key(find('input'), 'a', { repeat: true }).defaultPrevented).toBe(false)
    open.value = false
    await settle(1)
    expect(key(opener, 'Enter', { repeat: true }).defaultPrevented).toBe(true)
  })
})

describe('a double tap that a phone counts as two', () => {
  const tap = (target: Element, x: number, y: number): MouseEvent => {
    target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' }))
    const click = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: x, clientY: y })
    target.dispatchEvent(click)
    return click
  }
  test('presses nothing in what the first tap opened; a tap elsewhere does, and so does one later', async () => {
    const open = ref(false)
    const pressed: string[] = []
    const { opener, find } = show(open, {}, () => ['void', 'keep'].map((name) => h('button', { class: name, onClick: () => pressed.push(name) }, name)))
    tap(opener, 200, 700)
    await settle(1)
    // Vue drops an event that is as old as its listener.
    await Bun.sleep(2)
    expect(tap(find('.void'), 204, 706).defaultPrevented).toBe(true)
    tap(find('.keep'), 60, 706)
    expect(pressed).toEqual(['keep'])
    await Bun.sleep(360)
    tap(find('.void'), 204, 706)
    expect(pressed).toEqual(['keep', 'void'])
  })
})

describe('closing by the person', () => {
  test('an answer that comes late is about what was open then, not about what is open now', async () => {
    const open = ref(true)
    const answers: ((may: boolean) => void)[] = []
    const { find } = show(open, { mayClose: () => new Promise((resolve) => answers.push(resolve)) })
    await settle(1)
    escape(find('dialog'))
    open.value = false
    await settle(1)
    open.value = true
    await settle(1)
    // The first one is still unanswered, and does not keep the second from being asked.
    escape(find('dialog'))
    expect(answers.length).toBe(2)
    answers[0]!(true)
    await settle(1)
    expect(open.value).toBe(true)
    answers[1]!(true)
    await settle(1)
    expect(open.value).toBe(false)
  })
  test('nor about the next record, for which it was closed and opened again in one go', async () => {
    const open = ref(true)
    const answers: ((may: boolean) => void)[] = []
    const { find } = show(open, { mayClose: () => new Promise((resolve) => answers.push(resolve)) })
    await settle(1)
    escape(find('dialog'))
    open.value = false
    open.value = true
    answers[0]!(true)
    await settle(1)
    expect(open.value).toBe(true)
    escape(find('dialog'))
    answers[1]!(true)
    await settle(1)
    expect(open.value).toBe(false)
  })
  test('a question that fails leaves it open and can be asked again', async () => {
    const open = ref(true)
    let asked = 0
    let close!: () => void
    const failures: unknown[] = []
    const { reportError } = globalThis
    globalThis.reportError = (failure) => void failures.push(failure)
    const view = mount(defineComponent(() => {
      const dialog = ref<HTMLDialogElement | null>(null)
      const modal = useModal(dialog, open, { mayClose: () => { if (asked++ === 0) throw new Error('no draft'); return true } })
      close = modal.close
      return () => h('dialog', { ref: dialog, ...modal.bind.value })
    }))
    views.push(view)
    await settle(1)
    close()
    await settle(1)
    expect([open.value, failures.length]).toEqual([true, 1])
    close()
    await settle(1)
    globalThis.reportError = reportError
    expect(open.value).toBe(false)
  })
  test('a button of a form with method="dialog" closes it like the X: not while a call runs', async () => {
    const [open, busy] = [ref(true), ref(true)]
    const { find } = show(open, { busy }, () => h('form', { method: 'dialog' }, h('button', { class: 'done' }, 'Done')))
    await settle(1)
    const send = (): void => find<HTMLFormElement>('form').requestSubmit(find('.done'))
    send()
    await settle(1)
    expect(open.value).toBe(true)
    busy.value = false
    send()
    await settle(1)
    expect([open.value, closed]).toEqual([false, 1])
  })
  test('Escape and a press on the ground close it; one that began in a field does not', async () => {
    const open = ref(true)
    const { dialog, find } = show(open)
    await settle(1)
    find('input').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle(1)
    expect(open.value).toBe(true)
    press(dialog)
    await settle(1)
    expect([open.value, dialog.open, closed]).toEqual([false, false, 1])
    open.value = true
    await settle(1)
    escape(dialog)
    await settle(1)
    expect([open.value, dialog.open, closed]).toEqual([false, false, 2])
  })
  test('busy: neither Escape nor the ground nor close() closes it; the page does', async () => {
    const open = ref(true)
    const busy = ref(true)
    let close = (): void => undefined
    const component = defineComponent(() => {
      const dialog = ref<HTMLDialogElement | null>(null)
      const modal = useModal(dialog, open, { busy })
      close = modal.close
      return () => h('dialog', { ref: dialog, ...modal.bind.value })
    })
    const view = mount(component)
    views.push(view)
    await settle(1)
    const dialog = view.root.querySelector('dialog')!
    expect([dialog.getAttribute('closedby'), dialog.getAttribute('aria-busy')]).toEqual(['none', 'true'])
    escape(dialog)
    press(dialog)
    close()
    await settle(1)
    expect([open.value, dialog.open]).toEqual([true, true])
    busy.value = false
    await nextTick()
    expect([dialog.getAttribute('closedby'), dialog.getAttribute('aria-busy')]).toEqual(['closerequest', null])
    busy.value = true
    open.value = false
    await settle(1)
    expect(dialog.open).toBe(false)
  })
  test('persistent: only the buttons', async () => {
    const open = ref(true)
    const { dialog } = show(open, { persistent: true })
    await settle(1)
    escape(dialog)
    press(dialog)
    await settle(1)
    expect(open.value).toBe(true)
  })
  test('a browser that closes it at the second Escape without asking: it stands open again, and mayClose is asked', async () => {
    const open = ref(true)
    let asked = 0
    let may = false
    const { dialog, find } = show(open, { mayClose: () => { asked++; return may } })
    await settle(1)
    find('input').focus()
    // Chrome, with no press since the last one: the cancel cannot be prevented.
    const force = (): void => { dialog.dispatchEvent(new Event('cancel')); dialog.close() }
    force()
    await settle(1)
    expect([asked, open.value, dialog.open, closed, topModal.value === dialog, document.activeElement === find('input')]).toEqual([1, true, true, 0, true, true])
    may = true
    force()
    await settle(1)
    expect([asked, open.value, dialog.open, closed, topModal.value]).toEqual([2, false, false, 1, null])
  })
  test('nor does it close one that only its buttons close, or while a call runs', async () => {
    const [open, persistent, busy] = [ref(true), ref(true), ref(false)]
    let asked = 0
    const { dialog } = show(open, { persistent, busy, mayClose: () => { asked++; return true } })
    await settle(1)
    const force = (): void => { dialog.dispatchEvent(new Event('cancel')); dialog.close() }
    force()
    await settle(1)
    expect([asked, open.value, dialog.open]).toEqual([0, true, true])
    persistent.value = false
    busy.value = true
    force()
    await settle(1)
    expect([asked, open.value, dialog.open]).toEqual([0, true, true])
    busy.value = false
    force()
    await settle(1)
    expect([asked, open.value, dialog.open]).toEqual([1, false, false])
  })
  test('mayClose is asked once, and its no keeps it open', async () => {
    const open = ref(true)
    let asked = 0
    let answer: (value: boolean) => void = () => undefined
    const { dialog } = show(open, { mayClose: () => new Promise<boolean>((resolve) => { asked++; answer = resolve }) })
    await settle(1)
    escape(dialog)
    escape(dialog)
    expect([asked, open.value]).toEqual([1, true])
    answer(false)
    await settle(1)
    expect(open.value).toBe(true)
    escape(dialog)
    answer(true)
    await settle(1)
    expect([asked, open.value]).toEqual([2, false])
  })
  test('the cancel of a file field inside it closes nothing', async () => {
    const open = ref(true)
    const { find } = show(open, {}, () => h('input', { type: 'file' }))
    await settle(1)
    const cancel = new Event('cancel', { bubbles: true, cancelable: true })
    find('input').dispatchEvent(cancel)
    await settle(1)
    expect([open.value, cancel.defaultPrevented]).toEqual([true, false])
  })
  test('a page that keeps the model keeps it open', async () => {
    const component = defineComponent(() => {
      const dialog = ref<HTMLDialogElement | null>(null)
      const kept = ref(true)
      const model = { get value() { return kept.value }, set value(_: boolean) {} } as Ref<boolean>
      Object.defineProperty(model, '__v_isRef', { value: true })
      const modal = useModal(dialog, model)
      return () => h('dialog', { ref: dialog, ...modal.bind.value })
    })
    const view = mount(component)
    views.push(view)
    await settle(1)
    escape(view.root.querySelector('dialog')!)
    await settle(1)
    expect(view.root.querySelector('dialog')!.open).toBe(true)
  })
  test('the browser closed it by itself: the model follows, once', async () => {
    const open = ref(true)
    const { dialog } = show(open)
    await settle(1)
    dialog.close()
    await settle(1)
    expect([open.value, closed, topModal.value]).toEqual([false, 1, null])
  })
})

describe('the way out without `overlay`', () => {
  const globals = globalThis as Record<string, unknown>
  afterEach(() => {
    delete globals['CSSTransition']
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)['getAnimations']
  })
  /** One running transition on the dialog, ended by the answer. */
  function motion(): () => void {
    let end = (): void => undefined
    const finished = new Promise<void>((resolve) => { end = resolve })
    globals['CSSTransition'] = class { finished = finished; readonly effect: { target: Element }; constructor(effect: { target: Element }) { this.effect = effect } }
    ;(HTMLElement.prototype as unknown as Record<string, unknown>)['getAnimations'] = function (this: HTMLElement) {
      return [new (globals['CSSTransition'] as new (effect: { target: Element }) => object)({ target: this })]
    }
    return end
  }
  test('it stays open and marked until its transition ended', async () => {
    const end = motion()
    const open = ref(true)
    const { dialog } = show(open)
    await settle(1)
    open.value = false
    await settle(1)
    expect([dialog.open, dialog.dataset['closing'], closed]).toEqual([true, '', 0])
    end()
    await settle(1)
    expect([dialog.open, dialog.dataset['closing'], closed]).toEqual([false, undefined, 1])
  })
  test('opened again half way it turns round and stays', async () => {
    const end = motion()
    const open = ref(true)
    const { dialog } = show(open)
    await settle(1)
    const before = topOpening.value
    open.value = false
    await settle(1)
    open.value = true
    await settle(1)
    // Another opening: what was done in the one before is not taken back in this one.
    expect(topOpening.value !== null && topOpening.value !== before).toBe(true)
    end()
    await settle(1)
    expect([dialog.open, dialog.dataset['closing'], closed, topModal.value === dialog]).toEqual([true, undefined, 0, true])
    open.value = false
    await settle(1)
    end()
    await settle(1)
    expect([dialog.open, topModal.value, page.style.overflow]).toEqual([false, null, ''])
  })
  test('its page is put away by <KeepAlive> half way: opened again it can be seen', async () => {
    motion()
    const [open, at] = [ref(true), ref('one')]
    const One = defineComponent({ name: 'One', setup() {
      const dialog = ref<HTMLDialogElement | null>(null)
      const modal = useModal(dialog, open)
      return () => h('div', h('dialog', { ref: dialog, ...modal.bind.value }, h('input')))
    } })
    views.push(mount(defineComponent(() => () => h(KeepAlive, () => (at.value === 'one' ? h(One) : h('p', 'Two'))))))
    await settle(1)
    const dialog = topModal.value!
    open.value = false
    await settle(1)
    expect(dialog.dataset['closing']).toBe('')
    at.value = 'two'
    await settle(1)
    at.value = 'one'
    await settle(1)
    open.value = true
    await settle(1)
    expect([topModal.value === dialog, dialog.open, dialog.dataset['closing']]).toEqual([true, true, undefined])
  })
  test('opened again on its way out: the answer about the opening before closes nothing', async () => {
    motion()
    const open = ref(true)
    let answer!: (may: boolean) => void
    const { dialog } = show(open, { mayClose: () => new Promise((resolve) => (answer = resolve)) })
    await settle(1)
    escape(dialog)
    open.value = false
    await settle(1)
    open.value = true
    await settle(1)
    answer(true)
    await settle(1)
    expect([open.value, dialog.dataset['closing']]).toEqual([true, undefined])
  })
  test('on its way out a press does nothing: Enter on "Delete" after Escape deletes nothing; back again it does', async () => {
    motion()
    const open = ref(true)
    let deleted = 0
    let sent = 0
    const { find } = show(open, {}, () => [h('form', { onSubmit: (event: Event) => { event.preventDefault(); sent++ } }, h('button', { class: 'delete', onClick: () => deleted++ }, 'Delete'))])
    await settle(1)
    open.value = false
    await settle(1)
    find('.delete').click()
    find<HTMLFormElement>('form').requestSubmit()
    expect([deleted, sent]).toEqual([0, 0])
    open.value = true
    await settle(1)
    await Bun.sleep(2)
    find('.delete').click()
    expect([deleted, sent]).toEqual([1, 1])
  })
  test('another <dialog> in its place: the end of the first exit does not close it', async () => {
    const end = motion()
    const open = ref(true)
    const at = ref(0)
    const view = mount(defineComponent(() => {
      const dialog = ref<HTMLDialogElement | null>(null)
      const modal = useModal(dialog, open)
      return () => h('div', h('dialog', { key: at.value, ref: dialog, ...modal.bind.value }, h('input')))
    }))
    views.push(view)
    await settle(1)
    open.value = false
    await settle(1)
    at.value = 1
    open.value = true
    await settle(1)
    end()
    await settle(1)
    const now = view.root.querySelector('dialog')!
    expect([open.value, now.open, topModal.value === now]).toEqual([true, true, true])
  })
})

describe('focus on the way back', () => {
  test('to the opener', async () => {
    const open = ref(false)
    const { opener } = show(open)
    opener.focus()
    open.value = true
    await settle(1)
    open.value = false
    await settle(1)
    expect(document.activeElement).toBe(opener)
  })
  test('to the pressed opener where a press gives no focus (Safari)', async () => {
    const open = ref(false)
    const { opener } = show(open)
    press(opener)
    expect(document.activeElement).toBe(document.body)
    await settle(1)
    open.value = false
    await settle(1)
    expect(document.activeElement).toBe(opener)
  })
  test('not to a button pressed long before, when a key opened it', async () => {
    const open = ref(false)
    const { opener, dialog } = show(open)
    opener.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    key(document.body, 'k', { ctrlKey: true })
    open.value = true
    await settle(1)
    expect(dialog.open).toBe(true)
    open.value = false
    await settle(1)
    expect(document.activeElement).not.toBe(opener)
  })
  test('to the next row when the opener was deleted, before it closed or just after', async () => {
    const rows = document.createElement('div')
    rows.innerHTML = ['a', 'b', 'c', 'd'].map((id) => `<p id="${id}"><button>Delete ${id}</button></p>`).join('')
    document.body.append(rows)
    const button = (id: string): HTMLElement => rows.querySelector<HTMLElement>(`#${id} button`)!
    const open = ref(false)
    show(open)
    button('b').focus()
    open.value = true
    await settle(1)
    rows.querySelector('#b')!.remove()
    open.value = false
    await settle(1)
    expect(document.activeElement).toBe(button('c'))
    open.value = true
    await settle(1)
    open.value = false
    await settle(1)
    rows.querySelector('#c')!.remove()
    await settle(1)
    expect(document.activeElement).toBe(button('d'))
  })
})

describe('the page behind it', () => {
  test('does not scroll while any modal is open, and gets its own style back', async () => {
    page.style.overflow = 'auto'
    const [first, second] = [ref(true), ref(false)]
    show(first)
    show(second)
    await settle(1)
    expect(page.style.overflow).toBe('hidden')
    second.value = true
    await settle(1)
    first.value = false
    await settle(1)
    expect(page.style.overflow).toBe('hidden')
    second.value = false
    await settle(1)
    expect(page.style.overflow).toBe('auto')
    page.style.overflow = ''
  })
})

describe('a second modal over a first', () => {
  test('Escape closes the upper one, the focus returns into the lower one, then to the page', async () => {
    const [lower, upper] = [ref(false), ref(false)]
    const under = show(lower, {}, () => h('button', { class: 'delete', onClick: () => (upper.value = true) }, 'Delete'))
    const over = show(upper, {}, () => h('button', { class: 'really' }, 'Delete customer'))
    under.opener.focus()
    press(under.opener)
    await settle(1)
    under.find('.delete').focus()
    press(under.find('.delete'))
    await settle(1)
    expect([modalUnder(over.dialog) === under.dialog, modalUnder(under.dialog), under.dialog.dataset['under'], over.dialog.dataset['under']]).toEqual([true, undefined, '', undefined])
    expect([topModal.value === over.dialog, document.activeElement?.className]).toEqual([true, 'really'])
    escape(topModal.value!)
    await settle(1)
    expect([over.dialog.open, under.dialog.open, topModal.value === under.dialog, document.activeElement?.className]).toEqual([false, true, true, 'delete'])
    expect(under.dialog.dataset['under']).toBeUndefined()
    escape(topModal.value!)
    await settle(1)
    expect([topModal.value, document.activeElement === under.opener]).toEqual([null, true])
  })
  test('both closed at once: the focus goes to the opener of the lower one, whichever closes first', async () => {
    for (const order of [[0, 1], [1, 0]] as const) {
      const models = [ref(false), ref(false)]
      const under = show(models[0]!, {}, () => h('button', { class: 'delete' }, 'Delete'))
      show(models[1]!, {}, () => h('button', { class: 'really' }, 'Delete customer'))
      under.opener.focus()
      models[0]!.value = true
      await settle(1)
      under.find('.delete').focus()
      // Behind an open modal the page takes no focus.
      under.opener.focus = () => { if (!topModal.value) HTMLElement.prototype.focus.call(under.opener) }
      models[1]!.value = true
      await settle(1)
      for (const at of order) models[at]!.value = false
      await settle(1)
      expect(document.activeElement).toBe(under.opener)
    }
  })
  test('one that stands inside the lower one closes with it', async () => {
    const [lower, upper] = [ref(true), ref(true)]
    const Inner = defineComponent(() => {
      const dialog = ref<HTMLDialogElement | null>(null)
      const modal = useModal(dialog, upper)
      return () => h('dialog', { ref: dialog, class: 'inner', ...modal.bind.value })
    })
    const { find } = show(lower, {}, () => h(Inner))
    await settle(1)
    lower.value = false
    await settle(2)
    expect([upper.value, find<HTMLDialogElement>('.inner').open, topModal.value, page.style.overflow]).toEqual([false, false, null, ''])
  })
})

test('a <dialog> that goes from the page by itself takes the lock and the focus with it', async () => {
  const open = ref(false)
  const at = ref(0)
  const view = mount(defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, open, { closed: () => closed++ })
    return () => h('div', [h('button', { class: 'opener' }, 'Open'), open.value ? h('dialog', { key: at.value, ref: dialog, ...modal.bind.value }, h('input')) : null])
  }))
  views.push(view)
  const opener = view.root.querySelector<HTMLElement>('.opener')!
  opener.focus()
  open.value = true
  await settle(1)
  const first = view.root.querySelector('dialog')!
  expect([topModal.value === first, page.style.overflow]).toEqual([true, 'hidden'])
  // Another element in its place is another opening.
  at.value = 1
  await settle(1)
  const second = view.root.querySelector('dialog')!
  expect([second !== first, second.open, topModal.value === second, page.style.overflow]).toEqual([true, true, true, 'hidden'])
  open.value = false
  await settle(1)
  expect([topModal.value, page.style.overflow, document.activeElement === opener, closed]).toEqual([null, '', true, 1])
})

test('a <dialog> whose record is gone (`v-if`) while the model still says open: the page is free again, and the model follows', async () => {
  const open = ref(true)
  const record = ref<string | null>('B-2291')
  const view = mount(defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, open, { closed: () => closed++ })
    return () => h('div', record.value ? h('dialog', { ref: dialog, ...modal.bind.value }, h('input')) : 'Nothing')
  }))
  views.push(view)
  await settle(1)
  expect(page.style.overflow).toBe('hidden')
  record.value = null
  await settle(1)
  expect([open.value, topModal.value, page.style.overflow, closed]).toEqual([false, null, '', 1])
})

test('a form with method="dialog" in a modal inside another closes its own, not the outer one', async () => {
  const [outer, inner] = [ref(true), ref(true)]
  const Inner = defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, inner, { mayClose: () => false })
    return () => h('dialog', { class: 'inner', ref: dialog, ...modal.bind.value }, h('form', { method: 'dialog' }, h('button', { class: 'done' }, 'Done')))
  })
  const { find } = show(outer, {}, () => [h(Inner)])
  await settle(1)
  find('.done').click()
  await settle(1)
  expect([outer.value, inner.value]).toEqual([true, true])
})

test('closed by a script that knows only the element: what stands inside closes with it, and the page is free', async () => {
  const [outer, inner] = [ref(true), ref(true)]
  const Inner = defineComponent(() => {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, inner, { persistent: true })
    return () => h('dialog', { class: 'inner', ref: dialog, ...modal.bind.value }, h('input'))
  })
  const { dialog } = show(outer, {}, () => [h(Inner)])
  await settle(2)
  dialog.close()
  await settle(3)
  expect([outer.value, inner.value, topModal.value, page.style.overflow]).toEqual([false, false, null, ''])
})

test('kept by <KeepAlive> while the page shows another one: closed, and the page scrolls', async () => {
  const [open, at] = [ref(true), ref('one')]
  const One = defineComponent({ name: 'One', setup() {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, open)
    return () => h('div', h('dialog', { ref: dialog, ...modal.bind.value }, h('input')))
  } })
  views.push(mount(defineComponent(() => () => h(KeepAlive, () => (at.value === 'one' ? h(One) : h('p', 'Two'))))))
  await settle(1)
  expect(page.style.overflow).toBe('hidden')
  at.value = 'two'
  await settle(2)
  expect([open.value, topModal.value, page.style.overflow]).toEqual([false, null, ''])
})

test('opened while <KeepAlive> shows another page: it waits, locks nothing, and is there when its page comes back', async () => {
  const [open, at] = [ref(false), ref('one')]
  const One = defineComponent({ name: 'One', setup() {
    const dialog = ref<HTMLDialogElement | null>(null)
    const modal = useModal(dialog, open)
    return () => h('div', h('dialog', { ref: dialog, ...modal.bind.value }, h('input')))
  } })
  views.push(mount(defineComponent(() => () => h(KeepAlive, () => (at.value === 'one' ? h(One) : h('p', 'Two'))))))
  await settle(1)
  at.value = 'two'
  await settle(1)
  open.value = true
  await settle(1)
  expect([topModal.value, page.style.overflow]).toEqual([null, ''])
  at.value = 'one'
  await settle(1)
  expect([topModal.value?.open, page.style.overflow]).toEqual([true, 'hidden'])
})

test('the answer to a question of a page that is gone closes nothing on the next one', async () => {
  const open = ref(true)
  let answer!: (may: boolean) => void
  const { view, dialog } = show(open, { mayClose: () => new Promise((resolve) => (answer = resolve)) })
  await settle(1)
  escape(dialog)
  view.unmount()
  views = []
  show(open)
  await settle(1)
  answer(true)
  await settle(1)
  expect(open.value).toBe(true)
})

test('unmounted while open it leaves nothing behind', async () => {
  const open = ref(false)
  const outside = document.body.appendChild(document.createElement('button'))
  outside.focus()
  const { view } = show(open)
  open.value = true
  await settle(1)
  view.unmount()
  expect([topModal.value, page.style.overflow, document.activeElement === outside, closed]).toEqual([null, '', true, 0])
})

describe('the keyboard of a phone', () => {
  test('what it covers is told to the open dialog, and not while the page is zoomed in', async () => {
    const seen = document.createTextNode('') as unknown as { height: number; offsetTop: number; scale: number; dispatchEvent: (event: Event) => void }
    Object.assign(seen, { height: window.innerHeight, offsetTop: 0, scale: 1 })
    ;(window as unknown as Record<string, unknown>)['visualViewport'] = seen
    try {
      const open = ref(true)
      const { dialog } = show(open)
      await settle(1)
      const covered = () => dialog.style.getPropertyValue('--ui-keyboard')
      expect(covered()).toBe('0px')
      seen.height -= 300
      seen.dispatchEvent(new Event('resize'))
      expect(covered()).toBe('300px')
      // The browser moved the page up under it by a part of that.
      seen.offsetTop = 120
      seen.dispatchEvent(new Event('scroll'))
      expect(covered()).toBe('180px')
      seen.scale = 2
      seen.dispatchEvent(new Event('resize'))
      expect(covered()).toBe('0px')
      open.value = false
      await settle(1)
      seen.scale = 1
      seen.dispatchEvent(new Event('resize'))
      expect(covered()).toBe('0px')
    } finally {
      delete (window as unknown as Record<string, unknown>)['visualViewport']
    }
  })
})
