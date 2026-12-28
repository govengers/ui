// Badge mounted (D69): a number and what a screen reader says instead, one that is taken away and who
// has the focus then. That it never wraps and what it looks like are browser checks; the contrast of
// the grey ground, which is mixed here and not in the tokens, is measured for every look.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { contrast, readTokens, resolve, type Scheme } from '../../scripts/contrast-core'
import { key, mount, settle, type Mounted } from '../../scripts/test/mount'
import Badge from './Badge.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

test('a number is written as people write it, cut at `max`, and read out as the sentence that was given', () => {
  const seen = (props: Record<string, unknown>) => {
    view?.unmount()
    view = mount(Badge as Component, () => props)
    return [...view.root.querySelectorAll('.ui-badge > span')].map(part => [part.textContent, part.getAttribute('aria-hidden')])
  }
  expect(seen({ count: 1284 })).toEqual([['1,284', null]])
  expect(seen({ count: 0 })).toEqual([['0', null]])
  expect(seen({ count: 99, max: 99 })).toEqual([['99', null]])
  expect(seen({ count: 120, max: 99, label: '120 cards' })).toEqual([['99+', 'true'], ['120 cards', null]])
})

test('taken away by a press or by Delete it hands the focus to the next one, then to the one before', async () => {
  const tags = ref(['Printing', 'Kiel', '2027'])
  view = mount(defineComponent(() => () => h('div', tags.value.map(tag => h(Badge, { key: tag, removable: true, onRemove: () => { tags.value = tags.value.filter(each => each !== tag) } }, { default: () => tag })))))
  const buttons = () => [...view!.root.querySelectorAll<HTMLButtonElement>('.ui-badge__remove')]
  const focused = () => document.activeElement?.parentElement?.textContent?.trim()
  const name = (button: Element) => button.getAttribute('aria-labelledby')!.split(' ').map(id => { const part = document.getElementById(id)!; return part.getAttribute('aria-label') ?? part.textContent }).join(' ')
  expect(buttons().map(name)).toEqual(['Remove Printing', 'Remove Kiel', 'Remove 2027'])
  await new Promise(resolve => setTimeout(resolve, 2))
  buttons()[1]!.focus()
  buttons()[1]!.click()
  await settle(1)
  expect([tags.value, focused()]).toEqual([['Printing', '2027'], '2027'])
  key(document.activeElement!, 'Delete')
  await settle(1)
  expect([tags.value, focused()]).toEqual([['Printing'], 'Printing'])
})

test('the grey ground holds its text at 4.5:1 on the page, a card, a hovered and a raised ground, in every look and both themes', () => {
  const root = join(import.meta.dir, '..')
  const base = readFileSync(join(root, 'tokens.css'), 'utf8')
  const mix = /\[data-variant="neutral"\][^}]*background: ([^;]+);/.exec(readFileSync(join(import.meta.dir, 'Badge.vue'), 'utf8'))![1]!
  const low: string[] = []
  for (const preset of readdirSync(join(root, 'presets')).filter(file => file.endsWith('.css'))) {
    const tokens = readTokens(`${base}\n${readFileSync(join(root, 'presets', preset), 'utf8')}`).set('--ground', mix)
    for (const scheme of ['light', 'dark'] as Scheme[]) for (const under of ['--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised']) {
      const ground = resolve(tokens, '--ground', scheme, resolve(tokens, under, scheme))
      const ratio = contrast(resolve(tokens, '--ui-ink-2', scheme), ground)
      if (ratio < 4.5) low.push(`${preset} ${scheme} ${under} ${ratio.toFixed(2)}`)
    }
  }
  expect(low).toEqual([])
})
