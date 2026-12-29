// Badge mounted (D69): a number and what a screen reader says instead, one that is taken away and who
// has the focus then. That it never wraps and what it looks like are browser checks; the contrast of
// the grounds, which are mixed here and not in the tokens, is measured for every look.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test } from 'bun:test'
import { defineComponent, h, ref, type Component } from 'vue'
import { distance, toHex } from '../../scripts/brand/oklch'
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
  const focused = () => document.activeElement?.closest('.ui-badge')?.querySelector('.ui-badge__text')?.textContent?.trim()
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

test('a key that is held down takes away one, and the cross says whole what it takes', async () => {
  const tags = ref(['Ropes, fenders and deck equipment', 'Kiel', '2027'])
  view = mount(defineComponent(() => () => h('div', tags.value.map(tag => h(Badge, { key: tag, removable: true, onRemove: () => { tags.value = tags.value.filter(each => each !== tag) } }, { default: () => tag })))))
  await new Promise(resolve => setTimeout(resolve, 2))
  const [first] = [...view.root.querySelectorAll<HTMLButtonElement>('.ui-badge__remove')]
  first!.focus()
  await settle(1)
  expect(first!.querySelector('[role="tooltip"]')?.textContent).toBe('Remove Ropes, fenders and deck equipment')
  const press = async (name: string, repeat: boolean) => {
    const event = new KeyboardEvent('keydown', { key: name, repeat, bubbles: true, cancelable: true })
    document.activeElement!.dispatchEvent(event)
    await settle(1)
    return event.defaultPrevented
  }
  await press('Delete', false)
  await press('Delete', true)
  // Enter presses a button again and again while it is down, unless that is refused.
  expect([await press('Enter', true), await press('Enter', false), tags.value]).toEqual([true, false, ['Kiel', '2027']])
})

test('a number that can be taken away has a name too', () => {
  view = mount(Badge as Component, () => ({ count: 3, label: '3 cards', removable: true }))
  expect(view.root.querySelector('button')!.getAttribute('aria-labelledby')!.split(' ').map(id => view!.root.querySelector(`[id="${id}"]`) !== null)).toEqual([true, true])
})

test('every ground has a shape on the page and holds its words at 4.5:1, also on a card, a hovered and a raised ground, in every look and both themes', () => {
  const root = join(import.meta.dir, '..')
  const base = readFileSync(join(root, 'tokens.css'), 'utf8')
  const style = readFileSync(join(import.meta.dir, 'Badge.vue'), 'utf8')
  const tint = /\.ui-badge \{[^}]*?  background: ([^;]+);/.exec(style)![1]!
  const line = /\.ui-badge \{[^}]*?  border: \S+ solid ([^;]+);/.exec(style)![1]!
  const grey = /\[data-variant="neutral"\][^}]*background: ([^;]+);/.exec(style)![1]!
  const low: string[] = []
  for (const preset of readdirSync(join(root, 'presets')).filter(file => file.endsWith('.css'))) for (const variant of ['neutral', 'info', 'success', 'warning', 'danger']) {
    const tokens = readTokens(`${base}\n${readFileSync(join(root, 'presets', preset), 'utf8')}`).set('--_dot', variant === 'neutral' ? 'var(--ui-muted)' : `var(--ui-${variant})`)
    // The shares of a look are percentages, one of them reckoned with; contrast-core reads plain ones.
    const share = (name: string) => parseFloat(tokens.get(name)!)
    const plain = (value: string) => value.replace(/min\(([\d.]+)%, calc\(([\d.]+) \* var\((--ui-badge-\w+)\)\)\)/, (_, most: string, factor: string, name: string) => `${Math.min(Number(most), Number(factor) * share(name))}%`).replace(/var\((--ui-badge-(?:tint|line))\)/, (_, name: string) => `${share(name)}%`)
    tokens.set('--ground', plain(variant === 'neutral' ? grey : tokens.get(`--ui-badge-${variant}`) ?? tint)).set('--line', plain(line))
    // A look with full grounds has one ink for the words on all of them.
    const full = tokens.get('--ui-on-badge') !== 'initial'
    const ink = variant === 'neutral' ? '--ui-ink-2' : full ? '--ui-on-badge' : variant === 'warning' ? '--ui-on-badge-warning' : `--ui-on-${variant}-soft`
    for (const scheme of ['light', 'dark'] as Scheme[]) for (const under of ['--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised']) {
      const place = resolve(tokens, under, scheme)
      const ground = resolve(tokens, '--ground', scheme, place)
      const words = contrast(resolve(tokens, ink, scheme), ground)
      const shape = Math.max(contrast(ground, place), share('--ui-badge-line') > 0 ? contrast(resolve(tokens, '--line', scheme, place), place) : 1)
      if (words < 4.5 || shape < 1.15) low.push(`${preset} ${scheme} ${variant} on ${under}: words ${words.toFixed(2)}, shape ${shape.toFixed(2)}`)
    }
  }
  expect(low).toEqual([])
})

test('what is good and what is new or chosen are told apart in every look, also where the accent is a green', () => {
  const root = join(import.meta.dir, '..')
  const base = readFileSync(join(root, 'tokens.css'), 'utf8')
  const near = readdirSync(join(root, 'presets')).filter(file => file.endsWith('.css')).flatMap(preset => {
    const tokens = readTokens(`${base}\n${readFileSync(join(root, 'presets', preset), 'utf8')}`)
    tokens.set('--good', `color-mix(in srgb, var(--ui-success) ${tokens.get('--ui-badge-tint')}, transparent)`)
    return (['light', 'dark'] as Scheme[]).flatMap(scheme => {
      const page = resolve(tokens, '--ui-bg', scheme)
      const apart = distance(toHex(resolve(tokens, '--good', scheme, page)), toHex(resolve(tokens, '--ui-badge-accent', scheme, page)))
      return apart < 0.035 ? [`${preset} ${scheme}: ${apart.toFixed(3)}`] : []
    })
  })
  expect(near).toEqual([])
})

test('told not to be plain it stands among plain ones and hangs out; without a word about it, it does not', () => {
  const hangs = (props: Record<string, unknown>) => {
    view?.unmount()
    view = mount(Badge as Component, () => props, { default: () => '12 days late' })
    const { hang, plain } = (view.root.querySelector('.ui-badge') as HTMLElement).dataset
    return [hang, plain]
  }
  expect([hangs({ plain: false }), hangs({ plain: true }), hangs({})]).toEqual([['true', undefined], [undefined, 'true'], [undefined, undefined]])
})
