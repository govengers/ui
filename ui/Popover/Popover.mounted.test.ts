// Popover mounted (D69): where the focus goes when it opens and closes, and that a press inside
// keeps it open.
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, nextTick, ref } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { isShown, usePopovers } from '../../scripts/test/popover'
import Popover from './Popover.vue'

usePopovers()
let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
  Reflect.deleteProperty(document.documentElement, 'clientHeight')
})
/** How high the screen is, until the test ends. */
const high = (px: number): void => void Object.defineProperty(document.documentElement, 'clientHeight', { value: px, configurable: true })

type Scope = { toggle: () => void; expanded: Record<string, unknown> }
const trigger = ({ toggle, expanded }: Scope) => h('button', { type: 'button', id: 'trigger', ...expanded, onClick: toggle }, 'Move')
const show = (props: Record<string, unknown> = {}, content: () => unknown = () => [h('p', 'Text'), h('input', { name: 'day' }), h('button', 'Move delivery')]) => {
  view = mount(Popover, () => props, { trigger, default: content })
  return view
}
const button = (): HTMLButtonElement => document.querySelector('#trigger')!
const panel = (): HTMLElement => document.querySelector('.ui-popover__panel')!
/** A press as the browser sends it: the pointer, the focus, the click. */
function press(element: HTMLElement): void {
  element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  element.focus()
  element.click()
}

test('it opens on its first field, and Escape by hand or the page gives the focus back to the trigger', async () => {
  const states: boolean[] = []
  show({ 'onUpdate:modelValue': (value: boolean) => states.push(value) })
  press(button())
  expect([isShown(panel()), document.activeElement?.getAttribute('name')]).toEqual([true, 'day'])
  await settle()
  expect(button().getAttribute('aria-expanded')).toBe('true')
  press(button())
  await settle()
  expect([isShown(panel()), document.activeElement?.id, states]).toEqual([false, 'trigger', [true, false]])
})

test('without a control in it the panel has the focus; autofocus false leaves it on the trigger', async () => {
  show({ label: 'Note' }, () => h('p', 'Ring at gate 3.'))
  press(button())
  expect(document.activeElement).toBe(panel())
  view!.unmount()
  show({ autofocus: false })
  press(button())
  expect([isShown(panel()), document.activeElement?.id]).toEqual([true, 'trigger'])
})

test('a press on text or on a label keeps the focus in the panel, so it stays open; focus elsewhere closes it', async () => {
  show()
  const outside = document.body.appendChild(document.createElement('button'))
  press(button())
  // What the browser does with a press on something that takes no focus: the next one above that does.
  expect(panel().getAttribute('tabindex')).toBe('-1')
  panel().focus()
  expect(isShown(panel())).toBe(true)
  outside.focus()
  expect(isShown(panel())).toBe(false)
  outside.remove()
})

test('open from the start, it does not take the focus from the page', async () => {
  show({ modelValue: true })
  await settle()
  expect([isShown(panel()), document.activeElement]).toEqual([true, document.body])
})

test('its title names it, and what is inside can close it', async () => {
  const open = ref(false)
  view = mount(defineComponent({ render: () => h(Popover, { title: 'Move the delivery', modelValue: open.value, 'onUpdate:modelValue': (value: boolean) => (open.value = value) }, {
    trigger, default: () => h('p', 'Text'), actions: ({ close }: { close: () => void }) => h('button', { id: 'cancel', onClick: close }, 'Cancel'),
  }) }))
  press(button())
  await settle()
  expect(document.getElementById(panel().getAttribute('aria-labelledby')!)?.textContent).toBe('Move the delivery')
  press(document.querySelector<HTMLElement>('#cancel')!)
  await settle()
  expect([open.value, document.activeElement?.id]).toEqual([false, 'trigger'])
})

test('the row that held the trigger goes with the action: the focus is on the next row', async () => {
  const rows = ref(['one', 'two'])
  view = mount(defineComponent({ render: () => h('ul', rows.value.map(row => h('li', { key: row }, h(Popover, null, {
    trigger: ({ toggle, expanded }: Scope) => h('button', { id: row, ...expanded, onClick: toggle }, row),
    default: ({ close }: { close: () => void }) => h('button', { id: `delete-${row}`, onClick: () => { close(); rows.value = rows.value.filter(each => each !== row) } }, 'Delete'),
  })))) }))
  press(document.querySelector<HTMLElement>('#one')!)
  press(document.querySelector<HTMLElement>('#delete-one')!)
  await nextTick()
  await settle()
  expect([rows.value, document.activeElement?.id]).toEqual([['two'], 'two'])
})

test('Escape in the panel, with the focus lost to nowhere before it opened, ends on the trigger', async () => {
  show()
  button().click()
  await settle()
  expect(isShown(panel())).toBe(true)
  key(document.activeElement!, 'Escape')
  ;(document.activeElement as HTMLElement).blur()
  panel().hidePopover()
  await settle()
  expect(document.activeElement?.id).toBe('trigger')
})

test('where neither side has room it goes over its trigger, but a panel under a field somebody types in does not', () => {
  high(390)
  const side = (props: Record<string, unknown>): string | undefined => {
    show(props)
    button().getBoundingClientRect = () => ({ left: 16, top: 170, width: 80, height: 44, right: 96, bottom: 214, x: 16, y: 170, toJSON: () => '' })
    Object.defineProperty(panel(), 'offsetHeight', { value: 380, configurable: true })
    press(button())
    return panel().dataset['placement']
  }
  expect(side({ title: 'Move the delivery' })).toBe('over')
  view!.unmount()
  expect(side({ autofocus: false })).toBe('bottom')
  view!.unmount()
  expect(side({ autofocus: false, role: 'menu' })).toBe('over')
})

test('the menu of a table row stands under the row, not over its second line; that of a row drawn as a card at its button', () => {
  high(780)
  const box = (top: number, height: number) => () => ({ left: 16, top, width: 44, height, right: 60, bottom: top + height, x: 16, y: top, toJSON: () => '' })
  const topOf = (rowHeight: number, role: string): string => {
    show({ role })
    const row = document.createElement('tr')
    row.getBoundingClientRect = box(200, rowHeight)
    button().closest = ((selector: string) => (selector === 'tr' ? row : null)) as typeof Element.prototype.closest
    button().getBoundingClientRect = box(222, 44)
    press(button())
    const { top } = panel().style
    view!.unmount()
    return top
  }
  expect([topOf(88, 'menu'), topOf(300, 'menu'), topOf(88, 'dialog')]).toEqual(['292px', '270px', '270px'])
})

test('what is read as a whole has the page scrolled until it fits beside its trigger', () => {
  high(780)
  /** How far the page goes for a trigger at 370, and where the panel is then. */
  const scrolls = (props: Record<string, unknown>, reaches: Record<string, number>): unknown[] => {
    show(props)
    const asked: string[] = []
    let top = 370
    button().getBoundingClientRect = () => ({ left: 16, top, width: 80, height: 44, right: 96, bottom: top + 44, x: 16, y: top, toJSON: () => '' })
    button().scrollIntoView = (how) => {
      const { block } = how as { block: string }
      asked.push(block)
      top = reaches[block]!
    }
    Object.defineProperty(panel(), 'offsetHeight', { value: 440, configurable: true })
    press(button())
    const seen = [...asked, panel().dataset['placement']]
    view!.unmount()
    return seen
  }
  expect(scrolls({ whole: true }, { start: 16, end: 720 })).toEqual(['start', 'bottom'])
  // At the end of a page there is nothing below to scroll to.
  expect(scrolls({ whole: true }, { start: 330, end: 720 })).toEqual(['start', 'end', 'top'])
  expect(scrolls({}, { start: 16, end: 720 })).not.toContain('start')
})

test('what is built only while it is open gets the focus, too, unless somebody took it elsewhere', async () => {
  const open = ref(false)
  view = mount(defineComponent({ render: () => h(Popover, { 'modelValue': open.value, 'onUpdate:modelValue': (now: boolean) => { open.value = now } }, {
    trigger: ({ toggle, expanded }: Scope) => h('button', { id: 'trigger', ...expanded, onClick: toggle }, 'Columns'),
    default: () => (open.value ? h('button', { id: 'late' }, 'Late') : undefined),
  }) }))
  const late = (): HTMLElement => document.querySelector('#late')!
  press(document.querySelector<HTMLElement>('#trigger')!)
  await settle()
  expect(document.activeElement).toBe(late())
})

test('with nothing to press in it and more than fits, what scrolls has the focus, for the arrow keys', async () => {
  show({}, () => [h('p', 'A long list')])
  const body = panel().querySelector<HTMLElement>('.ui-popover__body')!
  press(button())
  expect(document.activeElement === panel()).toBe(true)
  await settle()
  press(button())
  await settle()
  Object.defineProperties(body, { scrollHeight: { value: 900 }, clientHeight: { value: 300 } })
  press(button())
  expect(document.activeElement === body).toBe(true)
})

test('a form that is built late comes before the actions that were there already', async () => {
  const open = ref(false)
  view = mount(defineComponent({ render: () => h(Popover, { 'modelValue': open.value, 'onUpdate:modelValue': (now: boolean) => { open.value = now } }, {
    trigger: ({ toggle, expanded }: Scope) => h('button', { id: 'trigger', ...expanded, onClick: toggle }, 'Move'),
    default: () => (open.value ? h('input', { name: 'day' }) : undefined),
    actions: () => h('button', { id: 'cancel' }, 'Cancel'),
  }) }))
  press(document.querySelector<HTMLElement>('#trigger')!)
  await settle()
  expect(document.activeElement?.getAttribute('name')).toBe('day')
})

test('a live update that takes its row while the focus is in the panel hands it to the next row', async () => {
  const rows = ref(['one', 'two'])
  view = mount(defineComponent({ render: () => h('ul', rows.value.map((row) => h('li', { key: row }, h(Popover, {}, {
    trigger: ({ toggle, expanded }: Scope) => h('button', { id: row, ...expanded, onClick: toggle }, 'Move'),
    default: () => h('input', { name: 'day' }),
  })))) }))
  press(document.querySelector<HTMLElement>('#one')!)
  await settle()
  expect(document.activeElement?.getAttribute('name')).toBe('day')
  rows.value = ['two']
  await settle()
  expect(document.activeElement?.id).toBe('two')
})

test('closed and opened again in one go it tells of both, and a hidden field with autofocus does not get the focus', async () => {
  const heard: string[] = []
  const popover = ref<{ open: () => void; close: () => void }>()
  view = mount(defineComponent({ render: () => h(Popover, { ref: popover, onOpen: () => void heard.push('open'), onClose: () => void heard.push('close') }, {
    trigger: ({ toggle, expanded }: Scope) => h('button', { id: 'trigger', ...expanded, onClick: toggle }, 'Move'),
    default: () => [h('input', { name: 'reason', autofocus: true, inert: true }), h('input', { name: 'day' })],
  }) }))
  popover.value!.open()
  await settle()
  expect(document.activeElement?.getAttribute('name')).toBe('day')
  popover.value!.close()
  popover.value!.open()
  await settle()
  expect(heard).toEqual(['open', 'close', 'open'])
  popover.value!.close()
  await settle()
  expect(heard).toEqual(['open', 'close', 'open', 'close'])
})
