// Dialog and what it shares with Sheet: the form around body and actions, the error, the question
// before typed text is lost, and useConfirm. Opening, closing and focus as such: ui/modal.test.ts.
import { describe, expect, test } from 'bun:test'
import { computed, defineComponent, h, provide, ref, type Component } from 'vue'
import { matchedRouteKey, useRouter } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { TestResizeObserver } from '../../scripts/test/resize'
import Button from '../Button/Button.vue'
import DateField from '../DateField/DateField.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import Select from '../Select/Select.vue'
import Sheet from '../Sheet/Sheet.vue'
import Switch from '../Switch/Switch.vue'
import { rememberFocus } from '../focus'
import { useSubmit } from '../submit'
import { useConfirm, type ConfirmRequest } from './confirm'
import Dialog from './Dialog.vue'

/** Vue drops an event that is as old as its listener, and nobody presses anything within a millisecond. */
async function rest(): Promise<void> {
  await settle(2)
  await Bun.sleep(2)
}
const button = (root: ParentNode, name: string): HTMLButtonElement => [...root.querySelectorAll('button')].find((one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === name)!
const click = (target: Element): void => void target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
const escape = async (dialog: HTMLDialogElement): Promise<void> => {
  if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
  await rest()
}
/** As a person types: the keys come before the change. */
function type(field: HTMLInputElement, value: string): Promise<void> {
  key(field, value.at(-1) ?? 'Backspace')
  field.value = value
  field.dispatchEvent(new Event('input', { bubbles: true }))
  return rest()
}

/** A page that changes a name, in a Dialog or a Sheet. */
async function rename(panel: Component, props: Record<string, unknown> = {}, send: (name: string) => unknown = () => undefined) {
  const open = ref(true)
  const name = ref('Brandhorst')
  const late = ref(false)
  const direct = ref(false)
  let sent = 0
  const view: Mounted = mount(defineComponent(() => {
    const { form, busy, error } = useSubmit(async () => { sent++; await send(name.value); open.value = false })
    return () => h(panel, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean) => (open.value = now), title: 'Rename supplier', form, busy: busy.value, error: error.value, ...props }, {
      default: () => [h(Input, { name: 'name', modelValue: name.value, 'onUpdate:modelValue': (now: unknown) => (name.value = String(now)) }), h(Switch, { name: 'late', modelValue: late.value, 'onUpdate:modelValue': (now: boolean) => (late.value = now) })],
      actions: ({ close }: { close: () => void }) => [h(Button, { onClick: close }, () => 'Cancel'), h(Button, { type: 'submit' }, () => 'Rename')],
    })
  }))
  await rest()
  const dialog = view.root.querySelector('dialog')!
  return { view, open, name, direct, dialog, field: dialog.querySelector('input')!, sent: () => sent, asks: () => dialog.querySelector('.ui-dialog__question') !== null }
}

for (const [name, panel] of [['Dialog', Dialog], ['Sheet', Sheet]] as const) {
  describe(`${name} with a form`, () => {
    test('body and actions stand in one form, the X outside of it, and sending closes it', async () => {
      const { dialog, open, sent } = await rename(panel)
      const form = dialog.querySelector('form')!
      expect([form.contains(button(dialog, 'Rename')), form.contains(dialog.querySelector('input')), form.contains(button(dialog, 'Close'))]).toEqual([true, true, false])
      expect(form.noValidate).toBe(true)
      form.requestSubmit(button(dialog, 'Rename'))
      await rest()
      expect([sent(), open.value]).toEqual([1, false])
    })
    test('a refusal stands above the actions and leaves it open', async () => {
      const { dialog, open } = await rename(panel, {}, () => { throw Object.assign(new Error('This name is on hold.'), { status: 409 }) })
      dialog.querySelector('form')!.requestSubmit(button(dialog, 'Rename'))
      await rest()
      expect([open.value, dialog.querySelector('[role="alert"]')?.textContent]).toEqual([true, 'This name is on hold.'])
    })
    test('nothing typed: Escape closes it at once', async () => {
      const { dialog, open, asks } = await rename(panel)
      await escape(dialog)
      expect([open.value, asks()]).toEqual([false, false])
    })
    test('something typed: Escape, the X and Cancel ask; the question takes the focus and gives it back', async () => {
      const { dialog, open, field, asks } = await rename(panel)
      field.focus()
      await type(field, 'Brandhorst & Co')
      await escape(dialog)
      expect([open.value, asks(), document.activeElement?.textContent?.trim()]).toEqual([true, true, 'Keep editing'])
      expect(dialog.querySelector<HTMLElement>('.ui-dialog__actions')!.hasAttribute('inert')).toBe(true)
      // A second one does not close it either.
      await escape(dialog)
      expect(open.value).toBe(true)
      click(button(dialog, 'Keep editing'))
      await rest()
      expect([asks(), document.activeElement === field, field.value]).toEqual([false, true, 'Brandhorst & Co'])
      for (const way of ['Close', 'Cancel']) {
        click(button(dialog, way))
        await rest()
        expect(asks()).toBe(true)
        expect(key(button(dialog, 'Keep editing'), 'Escape').defaultPrevented).toBe(true)
        await rest()
        expect(asks()).toBe(false)
      }
      click(button(dialog, 'Cancel'))
      await rest()
      click(button(dialog, 'Discard'))
      await rest()
      expect(open.value).toBe(false)
    })
    test('a press in the body is an answer to the question, too: it goes on', async () => {
      const { dialog, open, field, asks } = await rename(panel)
      await type(field, 'Brandhorst & Co')
      await escape(dialog)
      expect(asks()).toBe(true)
      field.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      await rest()
      expect([asks(), open.value]).toEqual([false, true])
    })
    test('so is the Tab key back into a field: the actions are there again, the focus stays in the field', async () => {
      const { dialog, field, asks } = await rename(panel)
      await type(field, 'Brandhorst & Co')
      await escape(dialog)
      expect([asks(), document.activeElement === button(dialog, 'Keep editing')]).toEqual([true, true])
      const other = dialog.querySelector<HTMLElement>('[role="switch"]')!
      other.focus()
      await rest()
      expect([asks(), document.activeElement === other, dialog.querySelector('.ui-dialog__actions')!.hasAttribute('inert')]).toEqual([false, true, false])
    })
    test('a switch pressed without a pointer or a key, as a screen reader does it, counts, too', async () => {
      const { dialog, open, asks } = await rename(panel)
      const late = dialog.querySelector<HTMLInputElement>('[role="switch"]')!
      late.focus()
      late.click()
      await rest()
      await escape(dialog)
      expect([open.value, asks()]).toEqual([true, true])
    })
    test('discarded and opened again: the focus begins at the first field, not where it was left', async () => {
      const { dialog, open, field } = await rename(panel)
      const late = dialog.querySelector<HTMLInputElement>('[role="switch"]')!
      late.focus()
      late.click()
      await rest()
      await escape(dialog)
      click(button(dialog, 'Discard'))
      await rest()
      open.value = true
      await rest()
      expect(document.activeElement).toBe(field)
    })
    test('typed and taken out again, or put in by the page: nothing to lose', async () => {
      const { dialog, open, name: text, field } = await rename(panel)
      await type(field, 'Brandhorst X')
      await type(field, 'Brandhorst')
      await escape(dialog)
      expect(open.value).toBe(false)
      open.value = true
      await rest()
      // The record arrives late, after the first key was pressed.
      key(field, 'Tab')
      text.value = 'Brandhorst KG'
      await rest()
      key(field, 'Tab')
      await escape(dialog)
      expect(open.value).toBe(false)
    })
    test('a switch counts, too, and the next opening starts afresh', async () => {
      const { dialog, open, asks } = await rename(panel)
      const toggle = dialog.querySelector<HTMLElement>('[role="switch"]')!
      toggle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      click(toggle)
      await rest()
      await escape(dialog)
      expect(asks()).toBe(true)
      open.value = false
      await rest()
      open.value = true
      await rest()
      expect(asks()).toBe(false)
      await escape(dialog)
      expect(open.value).toBe(false)
    })
  })
}

test('a dialog of two steps: going on asks nothing, what was typed in the first step still counts in the second', async () => {
  const steps = async (typed: string) => {
    const open = ref(true)
    const step = ref(1)
    const values = ref(['Bo Li', 'b.li@example.org'])
    const view = mount(defineComponent(() => {
      const { form } = useSubmit(async () => undefined)
      const field = (at: number, name: string) => h(Input, { key: name, name, modelValue: values.value[at], 'onUpdate:modelValue': (now: unknown) => (values.value[at] = String(now)) })
      return () => h(Dialog, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean) => (open.value = now), title: 'Invite', form }, {
        default: () => (step.value === 1 ? field(0, 'name') : field(1, 'mail')),
        actions: () => h(Button, { onClick: () => step.value++ }, () => 'Next'),
      })
    }))
    await rest()
    const dialog = view.root.querySelector('dialog')!
    if (typed) await type(dialog.querySelector('input')!, typed)
    button(dialog, 'Next').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    click(button(dialog, 'Next'))
    await rest()
    expect(dialog.querySelector('input')!.name).toBe('mail')
    await escape(dialog)
    return open.value
  }
  expect([await steps(''), await steps('Bo Lin')]).toEqual([false, true])
})

/** What a reload or a closed tab would ask now. */
const unloadAsks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
/** The Dialog in a page of the router, as `<RouterView>` gives it one. */
const InPage = defineComponent({
  inheritAttrs: false,
  setup: (_, { attrs, slots }) => {
    const router = useRouter()
    provide(matchedRouteKey, computed(() => router.currentRoute.value.matched[0]))
    return () => h(Dialog, attrs as never, slots)
  },
})

test('another page waits for the answer to the question, a tab of the same page does not', async () => {
  const { view, dialog, field, asks, open } = await rename(InPage)
  const at = () => view.router.currentRoute.value.path
  await view.router.push('/suppliers')
  await type(field, 'Brandhorst & Co')
  await view.router.push('/suppliers?tab=closed')
  expect([at(), asks()]).toEqual(['/suppliers', false])
  const stays = view.router.push('/customers')
  await rest()
  expect([at(), asks(), open.value]).toEqual(['/suppliers', true, true])
  click(button(dialog, 'Keep editing'))
  await stays
  expect([at(), asks(), field.value]).toEqual(['/suppliers', false, 'Brandhorst & Co'])
  // A second way out while the first still waits: the last one counts.
  const first = view.router.push('/customers')
  await rest()
  const second = view.router.push('/orders')
  await rest()
  click(button(dialog, 'Discard'))
  await Promise.all([first, second])
  expect([at(), open.value]).toEqual(['/orders', false])
})

test('Back waits for the answer, too, where it leads to another tab of the same page', async () => {
  const { view, dialog, field, asks, open } = await rename(InPage)
  const at = () => view.router.currentRoute.value.fullPath
  await view.router.push('/suppliers?tab=closed')
  await view.router.push('/suppliers')
  await type(field, 'Brandhorst & Co')
  view.router.back()
  await rest()
  expect([at(), asks()]).toEqual(['/suppliers', true])
  click(button(dialog, 'Keep editing'))
  await rest()
  expect([at(), open.value, field.value]).toEqual(['/suppliers', true, 'Brandhorst & Co'])
  view.router.back()
  await rest()
  click(button(dialog, 'Discard'))
  await rest()
  expect([at(), open.value]).toEqual(['/suppliers?tab=closed', false])
})

test('where the actions are the only way out Back is none, and the way an action takes is free', async () => {
  const { view, open } = await rename(InPage, { persistent: true })
  const at = () => view.router.currentRoute.value.fullPath
  await view.router.push('/suppliers?tab=closed')
  await view.router.push('/suppliers')
  view.router.back()
  await rest()
  expect([at(), open.value]).toEqual(['/suppliers', true])
  await view.router.push('/login')
  expect(at()).toBe('/login')
})

test('nothing typed, or on its way to the server: another page comes at once', async () => {
  const clean = await rename(InPage)
  await clean.view.router.push('/customers')
  expect([clean.view.router.currentRoute.value.path, clean.asks()]).toEqual(['/customers', false])
  const saving = await rename(InPage, {}, async () => { await saving.view.router.push('/suppliers/7') })
  await type(saving.field, 'Brandhorst & Co')
  saving.dialog.querySelector('form')!.requestSubmit(button(saving.dialog, 'Rename'))
  await rest()
  expect([saving.view.router.currentRoute.value.path, saving.asks()]).toEqual(['/suppliers/7', false])
})

test('a Dialog of the frame stays open from page to page, so it asks nothing', async () => {
  const { view, field, asks, open } = await rename(Dialog)
  await type(field, 'Brandhorst & Co')
  await view.router.push('/customers')
  expect([view.router.currentRoute.value.path, asks(), open.value]).toEqual(['/customers', false, true])
})

test('a reload asks only while something typed would be lost', async () => {
  const { dialog, field, open } = await rename(Dialog)
  expect(unloadAsks()).toBe(false)
  await type(field, 'Brandhorst & Co')
  expect(unloadAsks()).toBe(true)
  await escape(dialog)
  click(button(dialog, 'Discard'))
  await rest()
  expect([open.value, unloadAsks()]).toEqual([false, false])
})

test('dirty overrules what the fields say', async () => {
  const never = await rename(Dialog, { dirty: false })
  await type(never.field, 'x')
  await escape(never.dialog)
  expect(never.open.value).toBe(false)
  const always = await rename(Dialog, { dirty: true, form: undefined })
  expect(always.dialog.querySelector('form')).toBeNull()
  await escape(always.dialog)
  expect([always.open.value, always.asks()]).toEqual([true, true])
})

test('it keeps its upper edge when it grows, goes up only at the end of the screen, and takes its place anew in another one', async () => {
  const { dialog } = await rename(Dialog)
  const grows = (height: number): string => {
    Object.defineProperty(dialog, 'offsetHeight', { configurable: true, value: height })
    TestResizeObserver.last!.report()
    return dialog.style.marginTop
  }
  const screen = window.innerHeight
  expect([screen, grows(300), grows(350), grows(300)]).toEqual([768, '234px', '234px', '234px'])
  expect(grows(600)).toBe(`${screen - 600 - 32}px`)
  expect(grows(740)).toBe('14px')
  // Closed it is not drawn, and the next time it stands in the middle.
  expect([grows(0), grows(400)]).toEqual(['', '184px'])
})

test('asked from a sheet it stands over the sheet, when that one is wider', async () => {
  const sheet = await rename(Sheet, { side: 'right' })
  sheet.dialog.dataset['side'] = 'right'
  Object.defineProperties(sheet.dialog, { offsetWidth: { value: 448 }, offsetLeft: { value: 576 } })
  const over = await rename(Dialog, { size: 'sm' })
  const wide = (width: number): string => {
    Object.defineProperties(over.dialog, { offsetHeight: { configurable: true, value: 200 }, offsetWidth: { configurable: true, value: width } })
    TestResizeObserver.last!.report()
    return over.dialog.style.marginLeft
  }
  expect([wide(384), wide(512)]).toEqual(['608px', 'auto'])
})

test('while the call runs what was sent stays as it is, the focus waits in the dialog and returns to the field', async () => {
  const busy = ref(false)
  const view = mount(defineComponent(() => () => h(Dialog, { modelValue: true, title: 'Rename', busy: busy.value }, () => h('input', { name: 'name' }))))
  await rest()
  const field = view.root.querySelector('input')!
  expect(document.activeElement).toBe(field)
  const back = rememberFocus()
  busy.value = true
  await rest()
  expect([field.closest('[inert]') !== null, document.activeElement === view.root.querySelector('dialog')]).toEqual([true, true])
  busy.value = false
  await rest()
  back()
  expect([field.closest('[inert]'), document.activeElement === field]).toEqual([null, true])
})

test('as a preview it stands still: the page does not scroll to its error, and there is no X, for nothing closes', async () => {
  const { scrollIntoView } = HTMLElement.prototype
  const scrolled: string[] = []
  HTMLElement.prototype.scrollIntoView = function (this: Element) { scrolled.push(this.className) }
  try {
    const { dialog } = await rename(Dialog, { inline: true, error: 'They paid already.' })
    expect([scrolled, dialog.querySelector('[data-modal-close]')]).toEqual([[], null])
    const error = ref<string>()
    mount(defineComponent(() => () => h(Dialog, { modelValue: true, title: 'Void', error: error.value })))
    await rest()
    error.value = 'They paid already.'
    await rest()
    expect(scrolled).toEqual(['ui-dialog__error'])
  } finally {
    HTMLElement.prototype.scrollIntoView = scrollIntoView
  }
})

test('a second choice in a list of several counts, though the value of the list is still the first', async () => {
  const open = ref(true)
  const view = mount(defineComponent(() => {
    const { form } = useSubmit(() => Promise.resolve())
    return () => h(Dialog, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean | undefined) => (open.value = now ?? false), title: 'Filter', form }, () => h('select', { name: 'who', multiple: true }, ['Ines', 'Tomasz'].map((name, at) => h('option', { value: name, selected: at === 0 }, name))))
  }))
  await rest()
  const [dialog, list] = [view.root.querySelector('dialog')!, view.root.querySelector('select')!]
  key(list, 'ArrowDown')
  list.options[1]!.selected = true
  list.dispatchEvent(new Event('change', { bubbles: true }))
  await rest()
  await escape(dialog)
  expect([open.value, dialog.querySelector('.ui-dialog__question') !== null]).toEqual([true, true])
})

test('a sheet with a form that stands inside another one: sending it sends its own', async () => {
  const sent: string[] = []
  const Inner = defineComponent(() => {
    const { form } = useSubmit(async () => { sent.push('inner') })
    return () => h(Sheet, { modelValue: true, title: 'Part', form }, { default: () => h(Input, { name: 'part', modelValue: 'Chain' }), actions: () => h(Button, { type: 'submit' }, () => 'Add part') })
  })
  const view = mount(defineComponent(() => {
    const { form } = useSubmit(async () => { sent.push('outer') })
    return () => h(Sheet, { modelValue: true, title: 'Repair', form }, { default: () => [h(Input, { name: 'work', modelValue: 'Brakes' }), h(Inner)], actions: () => h(Button, { type: 'submit' }, () => 'Save repair') })
  }))
  await rest()
  view.root.querySelectorAll('form')[1]!.requestSubmit()
  await rest()
  expect(sent).toEqual(['inner'])
})

test('a required field in a closed panel that stands inside does not keep the form from being sent', async () => {
  const sent: string[] = []
  const view = mount(defineComponent(() => {
    const { form } = useSubmit(async () => { sent.push('repair') })
    return () => h(Sheet, { modelValue: true, title: 'Repair', form }, { default: () => [h(Input, { name: 'work', modelValue: 'Brakes' }), h(Sheet, { modelValue: false, title: 'Parts' }, () => h('input', { name: 'part', required: true }))] })
  }))
  await rest()
  view.root.querySelector('form')!.requestSubmit()
  await rest()
  expect(sent).toEqual(['repair'])
})

test('a date changed by an arrow key counts as typed, though no field says so with an event', async () => {
  const [open, day] = [ref(true), ref<string | null>('2027-01-08')]
  const view = mount(defineComponent(() => {
    const { form } = useSubmit(() => Promise.resolve())
    return () => h(Dialog, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean | undefined) => (open.value = now ?? false), title: 'Repair', form }, () => h(DateField, { name: 'ready', modelValue: day.value, 'onUpdate:modelValue': (now: string | null) => (day.value = now) }))
  }))
  await rest()
  const field = view.root.querySelector('input')!
  key(field, 'ArrowUp')
  field.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true }))
  await rest()
  expect(day.value).toBe('2027-01-09')
  await escape(view.root.querySelector('dialog')!)
  expect([open.value, view.root.querySelector('.ui-dialog__question') !== null]).toEqual([true, true])
})

test('opened with Enter for the next record: the key that comes up in it has typed nothing, though a list shows the record a moment later', async () => {
  const [open, mechanic, work] = [ref(false), ref('Tomasz'), ref('')]
  const view = mount(defineComponent(() => {
    const { form } = useSubmit(() => Promise.resolve())
    return () => h(Sheet, { modelValue: open.value, 'onUpdate:modelValue': (now: boolean) => (open.value = now), title: 'Repair', form }, () => [
      h(Input, { name: 'work', modelValue: work.value, 'onUpdate:modelValue': (now: unknown) => (work.value = String(now)) }),
      h(Select, { name: 'mechanic', modelValue: mechanic.value, options: ['Ines', 'Tomasz'].map((value) => ({ value, label: value })) }),
    ])
  }))
  await rest()
  mechanic.value = 'Ines'
  open.value = true
  await rest()
  const dialog = view.root.querySelector('dialog')!
  const field = dialog.querySelector('input')!
  expect(document.activeElement).toBe(field)
  field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
  await rest()
  await escape(dialog)
  expect(open.value).toBe(false)
  // What is typed next is asked about.
  open.value = true
  await rest()
  field.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }))
  await type(field, 'New rear light')
  await escape(dialog)
  expect([open.value, dialog.querySelector('.ui-dialog__question') !== null]).toEqual([true, true])
})

test('danger is announced as an alert', async () => {
  expect((await rename(Dialog, { variant: 'danger' })).dialog.getAttribute('role')).toBe('alertdialog')
  expect((await rename(Dialog)).dialog.hasAttribute('role')).toBe(false)
})

describe('useConfirm', () => {
  function page(): { confirm: (request: ConfirmRequest) => Promise<boolean>; view: Mounted; dialog: () => HTMLDialogElement } {
    let confirm!: (request: ConfirmRequest) => Promise<boolean>
    const view = mount(defineComponent(() => {
      confirm = useConfirm()
      return () => h('button', { class: 'opener' }, 'Void')
    }))
    return { confirm, view, dialog: () => [...document.querySelectorAll('dialog')].at(-1)! }
  }
  const voids = { title: 'Void invoice 2026-0417?', text: 'Bo Li gets a mail.', action: 'Void invoice', danger: true, call: 'voidInvoice' }

  test('Cancel has the focus and answers false; run is not called', async () => {
    const { confirm, view, dialog } = page()
    view.root.querySelector<HTMLElement>('.opener')!.focus()
    let ran = 0
    const answer = confirm({ ...voids, run: () => void ran++ })
    await rest()
    expect([dialog().open, document.activeElement?.textContent?.trim(), button(dialog(), 'Void invoice').dataset['action']]).toEqual([true, 'Cancel', 'voidInvoice'])
    click(button(dialog(), 'Cancel'))
    expect([await answer, ran]).toEqual([false, 0])
    await rest()
    expect(document.activeElement).toBe(view.root.querySelector('.opener'))
  })
  test('stays while run is on its way, says why it was refused, and answers true after another try', async () => {
    const { confirm, dialog } = page()
    let refuse = true
    let go = (): void => undefined
    const answer = confirm({ ...voids, run: async () => {
      await new Promise<void>((resolve) => { go = resolve })
      if (refuse) throw Object.assign(new Error('They paid €96.50 already.'), { status: 409 })
    } })
    await rest()
    const form = dialog().querySelector('form')!
    form.requestSubmit(button(dialog(), 'Void invoice'))
    await rest()
    await escape(dialog())
    expect([dialog().open, button(dialog(), 'Void invoice').getAttribute('aria-busy')]).toEqual([true, 'true'])
    go()
    await rest()
    expect([dialog().open, dialog().querySelector('[role="alert"]')?.textContent]).toEqual([true, 'They paid €96.50 already.'])
    refuse = false
    form.requestSubmit(button(dialog(), 'Void invoice'))
    await rest()
    go()
    expect(await answer).toBe(true)
    await rest()
    expect(dialog().open).toBe(false)
  })
  test('a word that has to be typed first', async () => {
    const { confirm, dialog } = page()
    let ran = 0
    const answer = confirm({ title: 'Destroy the books of 2016?', action: 'Destroy 2016', type: 'Books 2016 (a+b)', run: () => void ran++ })
    await rest()
    const field = dialog().querySelector('input')!
    expect(document.activeElement).toBe(field)
    const form = dialog().querySelector('form')!
    await type(field, 'books 2016')
    form.requestSubmit(button(dialog(), 'Destroy 2016'))
    await rest()
    expect([ran, dialog().querySelector('[role="alert"]')?.textContent?.includes('letter by letter')]).toEqual([0, true])
    await type(field, 'Books 2016 (a+b)')
    form.requestSubmit(button(dialog(), 'Destroy 2016'))
    expect([await answer, ran]).toEqual([true, 1])
  })
  test('a thing without a name does not take the safeguard away: the words of the button are typed then', async () => {
    const { confirm, dialog } = page()
    let ran = 0
    void confirm({ title: 'Delete this project?', action: 'Delete project', type: ' ', run: () => void ran++ })
    await rest()
    const field = dialog().querySelector('input')!
    dialog().querySelector('form')!.requestSubmit(button(dialog(), 'Delete project'))
    await rest()
    expect([ran, dialog().textContent!.includes('Type “Delete project”')]).toEqual([0, true])
    await type(field, 'Delete project')
    dialog().querySelector('form')!.requestSubmit(button(dialog(), 'Delete project'))
    await rest()
    expect(ran).toBe(1)
  })
  test('a refusal of the server at the field is not taken for a wrong word', async () => {
    const { confirm, dialog } = page()
    void confirm({ title: 'Destroy the books of 2016?', action: 'Destroy 2016', type: 'Books 2016', run: () => Promise.reject(Object.assign(new Error('no'), { status: 422, fields: { confirm: 'The audit still needs them.' } })) })
    await rest()
    await type(dialog().querySelector('input')!, 'Books 2016')
    dialog().querySelector('form')!.requestSubmit(button(dialog(), 'Destroy 2016'))
    await rest()
    expect(dialog().querySelector('.ui-field__error')?.textContent).toContain('The audit still needs them.')
  })
  test('a second question while the first one runs lies over it, and each gets its own answer', async () => {
    const { confirm, dialog } = page()
    let go = (): void => undefined
    const first = confirm({ ...voids, run: () => new Promise<void>((resolve) => { go = resolve }) })
    await rest()
    const under = dialog()
    under.querySelector('form')!.requestSubmit(button(under, 'Void invoice'))
    await rest()
    const second = confirm({ title: 'Void invoice 2026-0422?', action: 'Void invoice' })
    await rest()
    expect([under.isConnected, dialog() === under]).toEqual([true, false])
    click(button(dialog(), 'Cancel'))
    expect(await second).toBe(false)
    go()
    expect(await first).toBe(true)
  })
  test('has ids of its own: its title and its label name nothing on the page', async () => {
    let confirm!: (request: ConfirmRequest) => Promise<boolean>
    mount(defineComponent(() => {
      confirm = useConfirm()
      return () => h(Dialog, { modelValue: true, title: 'Books' }, () => h(Field, { label: 'Year' }, () => h(Input, { name: 'year' })))
    }))
    void confirm({ title: 'Destroy the books of 2015?', action: 'Destroy 2015', type: 'Books 2015' })
    await rest()
    const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  test('leaving the page while it runs answers with how it went', async () => {
    const { confirm, view, dialog } = page()
    let go = (): void => undefined
    const answer = confirm({ ...voids, run: () => new Promise<void>((resolve) => { go = resolve }) })
    await rest()
    dialog().querySelector('form')!.requestSubmit(button(dialog(), 'Void invoice'))
    await rest()
    view.unmount()
    go()
    expect(await answer).toBe(true)
  })
  test('leaving the page takes the question along and answers false', async () => {
    const { confirm, view } = page()
    const answer = confirm(voids)
    await rest()
    view.unmount()
    expect(await answer).toBe(false)
    expect(document.querySelector('dialog')).toBeNull()
  })
})
