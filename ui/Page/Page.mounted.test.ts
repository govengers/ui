// Page mounted: the first page of a document stands at once, the one that takes its place fades in.
// And what it tells its children in CSS, which no mounted test can see.
import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { Glob } from 'bun'
import { h, type Component } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Table from '../Table/Table.vue'

const wait = () => new Promise(resolve => setTimeout(resolve, 5))

test('the first pages of a document stand, the next one arrives', async () => {
  // A copy of its own: another test of this process may have shown a page before.
  const { default: Fresh } = await import('./Page.vue?fresh' as string) as { default: Component }
  const first = mount(() => [h(Fresh), h(Fresh)])
  await settle()
  const before = [...first.root.querySelectorAll('.ui-page')].map(page => page.hasAttribute('data-arrives'))
  await wait()
  first.unmount()
  const next = mount(Fresh, () => ({ 'data-page': 'orders.detail', width: 'fill' }))
  await settle()
  const page = next.root.querySelector<HTMLElement>('.ui-page')!
  expect(before).toEqual([false, false])
  expect([page.dataset['page'], page.dataset['width'], page.hasAttribute('data-arrives')]).toEqual(['orders.detail', 'fill', true])
  next.unmount()
})

test('what makes the blocks of a page panes is asked of the look, so nothing of it reaches another one', async () => {
  const css = (await Bun.file(join(import.meta.dir, 'panes.css')).text()).replace(/\/\*[\s\S]*?\*\//g, '').trim()
  expect(css.startsWith('@container style(--ui-page-blocks: touch) {')).toBe(true)
  let depth = 0
  const ends = [...css].flatMap((sign, at) => { depth += sign === '{' ? 1 : sign === '}' ? -1 : 0; return sign === '}' && depth === 0 ? [at] : [] })
  expect(ends).toEqual([css.length - 1])
})

// The cards had their transparent line inside the ring, and all that stands in a pane began 1px beside the title of the page.
test('a pane has the ring as its only line, and keeps the one of the card where colours are not its own', async () => {
  const css = await Bun.file(join(import.meta.dir, 'panes.css')).text()
  const taken = css.match(/--ui-card-line-w: 0px/g) ?? []
  expect(taken.length).toBeGreaterThan(0)
  expect(css.match(/@media not \(forced-colors: active\) \{ --ui-card-line-w: 0px; \}/g)).toHaveLength(taken.length)
})

// A map or cards beside a record had the edge as a margin and again as a padding, and began 16px beside the title.
test('what stands over or instead of a table in a list has the edge of the page once', async () => {
  const css = await Bun.file(join(import.meta.dir, 'panes.css')).text()
  const rules = [...css.matchAll(/__list > :not\([^{]*\) \{([^}]*)\}/g)].map(([, rule]) => rule!.trim())
  expect(rules.filter((rule) => rule.includes('margin-inline: var(--ui-page-p)'))).toHaveLength(1)
  expect(rules.filter((rule) => rule.startsWith('padding'))).toEqual(['padding: 0 0 var(--ui-page-p);'])
})

// The Table keeps a line for the ear in the place of its bar, so that place is never empty: two lines stood there again, with a strip between them.
test('a list beside a record that is a table and nothing over it begins with the line of its head', async () => {
  const css = await Bun.file(join(import.meta.dir, 'panes.css')).text()
  const bare = css.match(/&:has\(> (\.ui-detail-drawer__list > [^{]+)\) \{ border-block-start: 0;/)![1]!
  const list = (toolbar?: () => unknown) => mount(() => h('div', { class: 'ui-detail-drawer__list' }, [h(Table as Component, { columns: [{ key: 'name', label: 'Name' }], rows: [{ id: 1, name: 'Bo Li' }], rowKey: 'id', caption: 'Customers' }, toolbar && { toolbar })]))
  for (const [toolbar, found] of [[undefined, 1], [() => h('input'), 0]] as const) {
    const { root, unmount } = list(toolbar)
    expect(root.querySelectorAll(bare)).toHaveLength(found)
    unmount()
  }
})

// A Table right under a Page had no head that stays: both called the edge --_top, on the same element.
test('what a page sets on its children is made of names no other piece uses for itself', async () => {
  const ui = join(import.meta.dir, '..')
  const own = new Set([...(await Bun.file(join(import.meta.dir, 'Page.vue')).text()).matchAll(/> \* \{([^}]*)\}/g)].flatMap(([, rule]) => [...rule!.matchAll(/var\((--_[\w-]+)/g)].map(([, name]) => name!)))
  // The line of a pane is read by the cards themselves: they had a --_line of their own, and drew none.
  for (const [, name] of (await Bun.file(join(import.meta.dir, 'panes.css')).text()).matchAll(/box-shadow: var\((--_[\w-]+)/g)) own.add(name!)
  expect([...own]).toEqual(['--_page-top', '--_pane-ring', '--_pane-below'])
  const clashes: string[] = []
  for await (const file of new Glob('**/*.{vue,css}').scan(ui)) {
    if (file === 'Page/Page.vue' || file === 'Page/panes.css') continue
    const text = await Bun.file(join(ui, file)).text()
    for (const name of own) if (new RegExp(`${name}\\s*:`).test(text)) clashes.push(`${file} ${name}`)
  }
  expect(clashes).toEqual([])
})

// A DropOverlay after the Panes left a hidden mark behind them, and a short conversation ended in the middle of the screen.
test('in a page that fills the screen only what stands in it can be the last', async () => {
  const css = await Bun.file(join(import.meta.dir, 'Page.vue')).text()
  const last = css.match(/\[data-width="fill"\] > :nth-last-child\(1 of ([^{]+)\) \{/)![1]!
  const { root, unmount } = mount(() => [h('div'), h('dialog'), h('span', { hidden: true }), h('div', { popover: 'manual' })])
  expect([...root.children].filter(child => child.matches(last)).map(child => child.tagName)).toEqual(['DIV'])
  unmount()
})

test('a page whose pane covers a phone does not fade: what fades would lie behind the bars of the shell', async () => {
  const css = await Bun.file(join(import.meta.dir, 'Page.vue')).text()
  // Not "none": without the pane the animation would begin again.
  expect(css).toContain('.ui-page[data-arrives]:has([data-covers]) { animation-duration: 0s; }')
})
