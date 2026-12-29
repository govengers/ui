// The one rule for the place of the notice (D203): it is the last line of the page and has its own room. A test lays nothing
// out, so what is held here is who gives it that room; the pictures of the samples show the rest.
import { expect, test } from 'bun:test'
import { Glob } from 'bun'

const ui = new URL('../../', import.meta.url).pathname
const read = (path: string): Promise<string> => Bun.file(ui + path).text()
/** What stands between the braces of the first rule that begins with this selector. */
const rule = (css: string, selector: string): string => css.slice(css.indexOf(`${selector} {`) + selector.length + 2).split('}')[0]!

test('it stands in the flow, after the page and over the tabs, and measures nothing to find a place', async () => {
  const piece = await read('blocks/ConnectionBanner/ConnectionBanner.vue')
  const own = rule(piece, '\n.ui-connection')
  for (const says of ['order: 1', 'position: sticky', 'bottom: var(--ui-shell-tabs, 0px)']) expect(own).toContain(says)
  expect(piece).toContain('class="ui-connection" data-foot')
  expect(piece).not.toMatch(/getBoundingClientRect|ResizeObserver|position: (absolute|fixed);(?! inset: 0; z-index: -1)/)
})

test('the shell counts it to the lower edge, for the page and for <html>, and the tabs are only one part of that', async () => {
  const shell = await read('AppShell/AppShell.css')
  const whole = '.ui-app-shell, :global(:root:has(.ui-app-shell[data-whole]))'
  expect(shell).toContain(`${whole} { --ui-shell-tabs: 0px; --ui-sticky-bottom: calc(var(--ui-shell-tabs) + var(--ui-shell-foot, 0px)); }`)
  // Nobody else sets it there, but for the dock, which scrolls in itself.
  expect(shell.match(/--ui-sticky-bottom: (?!0px)/g)).toHaveLength(1)
})

test('what covers the tabs of a phone ends above it, and it goes down to the edge of the screen', async () => {
  const [shell, panes, piece] = await Promise.all(['AppShell/AppShell.css', 'Panes/Panes.css', 'blocks/ConnectionBanner/ConnectionBanner.vue'].map(read)) as [string, string, string]
  expect(rule(panes, ':is(.ui-panes, #_)[data-covers]')).toContain('inset: 0 0 var(--ui-shell-foot, 0px)')
  expect(rule(shell, '.ui-app-shell[data-size="phone"] .ui-app-shell__dock')).toContain('inset: var(--_bar) 0 var(--ui-shell-foot, 0px)')
  expect(piece).toMatch(/:is\(\[data-covered\], :has\(\.ui-panes\[data-covers~="in"\]\)\)[^{]*\{[^}]*translate: 0 var\(--ui-shell-tabs, 0px\)/)
})

test('no piece that sticks to the lower edge of the screen lies on it', async () => {
  // The foot of a panel, and of a pane, that scrolls in itself.
  const apart = ['blocks/ColumnsPicker/ColumnsList.vue', 'Panes/PaneFoot.vue']
  const on: string[] = []
  for (const path of new Glob('**/*.{vue,css}').scanSync(ui)) {
    if (apart.includes(path) || path.startsWith('AppShell/') || path.startsWith('blocks/ConnectionBanner/')) continue
    for (const [body, edge] of (await read(path)).matchAll(/position: sticky;[^{}]*?[^-\w](?:inset-block-end|bottom): ([^;}]+)/g)) {
      // A Table reads it once, as --_bottom.
      if (!/--ui-sticky-bottom|--_bottom/.test(edge!)) on.push(`${path}: ${body.slice(0, 80)}`)
    }
  }
  expect(on).toEqual([])
})
