// The sums behind Panes: what stands beside what in a width, and how wide each part is.
import { expect, test } from 'bun:test'
import { measureOf, roomOf, widthsOf } from './panes'

const [list, side] = [{ size: 20, min: 14 }, { size: 22, min: 16 }]

test('three panes stand side by side with their first sizes, then the side one lies over, then one at a time', () => {
  expect([90, 70, 69.9, 42, 41.9, 24].map((width) => roomOf(width, 28, { list, side }, 'side'))).toEqual(['wide', 'wide', 'medium', 'medium', 'narrow', 'narrow'])
  expect([69.9, 44, 43.9].map((width) => roomOf(width, 28, { list, side }, 'list'))).toEqual(['medium', 'medium', 'narrow'])
})

test('two stand beside each other as long as each has its least; what may lie over does so before', () => {
  expect([42, 41.9].map((width) => roomOf(width, 28, { list }, 'side'))).toEqual(['wide', 'narrow'])
  expect([48, 47.9, 28, 27.9].map((width) => roomOf(width, 28, { list }, 'list'))).toEqual(['wide', 'medium', 'medium', 'narrow'])
  expect([50, 49.9, 27.9].map((width) => roomOf(width, 28, { side }, 'side'))).toEqual(['wide', 'medium', 'narrow'])
})

test('not laid out yet, all of them are there', () => {
  expect(roomOf(0, 28, { list, side }, 'side')).toBe('wide')
  expect(widthsOf(0, 28, [{ name: 'list', want: 20, min: 14, max: 32 }])).toEqual({ list: 20, side: 0 })
})

test('a width stays within its limits, and the main one keeps its least: the last gives way first', () => {
  const [list, side] = [{ name: 'list' as const, min: 14, max: 32 }, { name: 'side' as const, min: 16, max: 36 }]
  expect(widthsOf(100, 28, [{ ...list, want: 50 }, { ...side, want: 5 }])).toEqual({ list: 32, side: 16 })
  expect(widthsOf(72, 28, [{ ...list, want: 24 }, { ...side, want: 30 }])).toEqual({ list: 24, side: 20 })
  expect(widthsOf(60, 28, [{ ...list, want: 24 }, { ...side, want: 30 }])).toEqual({ list: 16, side: 16 })
})

test('a size outside the usual limits moves them', () => {
  expect(measureOf('list', { label: 'Layers', size: 12 })).toEqual({ size: 12, min: 12, max: 32 })
  expect(measureOf('side', { label: 'Preview', size: 40 })).toEqual({ size: 40, min: 16, max: 40 })
})

test('what a pane covers is out of reach, a dialog of the page is not: it would be modal and unseen', async () => {
  const css = await Bun.file(new URL('./Panes.css', import.meta.url)).text()
  const [, hidden] = /^([^\n]*\.ui-page [^\n]*) \{ visibility: hidden/m.exec(css)!
  expect(hidden).toContain('.ui-page > :not(.ui-panes, dialog):has(~ .ui-panes[data-covers~="in"])')
  expect(hidden).toContain('.ui-panes[data-covers~="in"] ~ :not(.ui-panes, dialog)')
})

test('what sticks in a pane cannot rise over the pane that lies over it: every pane is a stacking context', async () => {
  const css = await Bun.file(new URL('Panes.css', import.meta.url)).text()
  expect(/\.ui-panes > :deep\(\.ui-pane\) \{([^}]*)\}/.exec(css)?.[1]).toContain('isolation: isolate;')
})

test('a PageHeader in a pane stands on the ground of the pane', async () => {
  const css = await Bun.file(new URL('Panes.css', import.meta.url)).text()
  expect(/\.ui-panes > :deep\(\.ui-pane\) \{([^}]*)\}/.exec(css)?.[1]).toContain('--ui-header-ground: var(--_pane-ground);')
})

test('what covers a phone stands above the bars of the shell from the first moment, and under the word that the line is cut', async () => {
  const heights = async (file: string): Promise<number[]> => [...(await Bun.file(new URL(file, import.meta.url)).text()).matchAll(/ z-index: calc\(var\(--ui-z-sticky\) \+ (\d+)\)/g)].map(([, above]) => Number(above))
  const covers = Number(/\[data-covers\] \{[^}]*z-index: calc\(var\(--ui-z-sticky\) \+ (\d+)\)/.exec(await Bun.file(new URL('./Panes.css', import.meta.url)).text())?.[1])
  expect(covers).toBeGreaterThan(Math.max(...await heights('../AppShell/AppShell.css')))
  expect(covers).toBeLessThan(Math.max(...await heights('../blocks/ConnectionBanner/ConnectionBanner.vue')))
})
