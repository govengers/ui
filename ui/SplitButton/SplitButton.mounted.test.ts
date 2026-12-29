// SplitButton mounted (D69): what goes to the main Button and what to the whole, two tab stops with a
// name each, both wait while it runs, and a way that was chosen does not become the main one.
import { afterEach, expect, test } from 'bun:test'
import { reactive, type Component } from 'vue'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import { usePopovers } from '../../scripts/test/popover'
import SplitButton from './SplitButton.vue'

usePopovers()

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

async function shown(initial: Record<string, unknown> = {}) {
  const pressed: string[] = []
  const props = reactive<Record<string, unknown>>({ items: [{ label: 'Issue without sending', action: 'issueInvoice', run: () => pressed.push('without') }], ...initial })
  view = mount(SplitButton as Component, () => ({ ...props, onClick: () => pressed.push('main') }), { default: () => 'Issue and send' })
  // Vue drops a click stamped in the millisecond its listener was attached.
  await new Promise(resolve => setTimeout(resolve, 2))
  const root = view.root.querySelector<HTMLElement>('.ui-split-button')!
  const [main, more] = [...root.querySelectorAll<HTMLButtonElement>('.ui-button')]
  return { props, pressed, root, main: main!, more, items: () => [...root.querySelectorAll<HTMLElement>('[role="menuitem"]')] }
}

test('attributes and a press belong to the main Button, class and style to the whole, and the chevron has a name of its own', async () => {
  const { root, main, more, pressed } = await shown({ class: 'mine', style: 'margin: 1px', 'data-action': 'issueInvoice', menuLabel: 'Other ways to issue', type: 'submit' })
  expect([root.classList.contains('mine'), root.style.margin, main.classList.contains('mine')]).toEqual([true, '1px', false])
  expect([main.type, main.dataset['action'], more!.type, more!.dataset['action']]).toEqual(['submit', 'issueInvoice', 'button', undefined])
  expect([main.textContent!.trim(), more!.getAttribute('aria-label'), more!.getAttribute('aria-haspopup')]).toEqual(['Issue and send', 'Other ways to issue', 'menu'])
  expect([main.tabIndex, more!.tabIndex]).toEqual([0, 0])
  main.click()
  more!.click()
  expect(pressed).toEqual(['main'])
})

test('a way does its own thing once and stays where it is', async () => {
  const { main, more, items, pressed } = await shown()
  more!.click()
  await settle(1)
  items()[0]!.click()
  await settle(1)
  expect(pressed).toEqual(['without'])
  expect(main.textContent!.trim()).toBe('Issue and send')
})

test('while it runs the main one is busy, neither can be pressed, and both come back', async () => {
  const { props, main, more, pressed } = await shown()
  more!.focus()
  props['loading'] = true
  await settle(1)
  expect([main.getAttribute('aria-busy'), main.getAttribute('aria-disabled'), more!.getAttribute('aria-disabled')]).toEqual(['true', 'true', 'true'])
  expect(document.activeElement === more).toBe(true)
  main.click()
  more!.click()
  await settle(1)
  expect([pressed, more!.getAttribute('aria-expanded')]).toEqual([[], 'false'])
  props['loading'] = false
  props['done'] = true
  await settle(1)
  expect([main.dataset['state'], more!.dataset['state'], more!.getAttribute('aria-disabled')]).toEqual(['done', undefined, null])
})

test('disabled with a reason both say why; the ring of one has the ground between itself and the other', async () => {
  const { main, more } = await shown({ disabled: true, reason: 'November is filed.' })
  expect([main, more!].map(button => [document.getElementById(button.getAttribute('aria-describedby')!)?.textContent, button.disabled, button.getAttribute('aria-disabled')])).toEqual([['November is filed.', false, 'true'], ['November is filed.', false, 'true']])
  // On a filled Button the ring has its colour: without the line of ground one side of it is not there.
  expect(await Bun.file(`${import.meta.dir}/SplitButton.vue`).text()).toMatch(/:focus-visible \{[^}]*box-shadow: calc\(var\(--_side\) \* 2px\) 0 var\(--ui-surface\)/)
})

test('off by a reason or while it runs, its menu opens by no key either, and one that is open closes', async () => {
  const { props, more, items, pressed } = await shown({ disabled: true, reason: 'November is filed.' })
  const open = () => more!.getAttribute('aria-expanded')
  more!.focus()
  key(more!, 'ArrowDown')
  await settle(1)
  expect(open()).toBe('false')
  props['disabled'] = false
  await settle(1)
  key(more!, 'ArrowDown')
  await settle(1)
  expect([open(), items().length]).toEqual(['true', 1])
  props['loading'] = true
  await settle(4)
  expect(open()).toBe('false')
  key(more!, 'ArrowUp')
  await settle(1)
  expect([open(), pressed]).toEqual(['false', []])
})

test('without other ways it is one Button', async () => {
  for (const items of [[], [{ heading: 'Not for you', items: [] }], [{ label: '-' }]]) {
    const { root, main, more } = await shown({ items })
    expect([more, root.querySelector('[role="menu"]'), main.classList.contains('ui-split-button__main')]).toEqual([undefined, null, false])
    view!.unmount()
  }
})

test('when the last other way goes, the focus goes from the chevron, or from its menu, to the main one', async () => {
  for (const opened of [false, true]) {
    const { props, main, more, items } = await shown()
    more!.focus()
    if (opened) {
      key(more!, 'ArrowDown')
      await settle(2)
      expect(document.activeElement === items()[0]).toBe(true)
    }
    props['items'] = []
    await settle(2)
    expect(document.activeElement === main).toBe(true)
    view!.unmount()
  }
})
