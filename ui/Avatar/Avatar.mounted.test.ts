// Avatar mounted (D69): what it is called, which letters a name becomes, and that a picture which is
// slow or broken leaves the letters there. The shapes of presence and the notch are browser checks; the
// contrast of the six grounds, which are mixed here and not in the tokens, is measured for every look.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test } from 'bun:test'
import { ref, type Component } from 'vue'
import { contrast, readTokens, resolve, type Scheme } from '../../scripts/contrast-core'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import Avatar from './Avatar.vue'
import { initialsOf, toneOf } from './initials'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})
const part = (name: string) => view!.root.querySelector(`.ui-avatar__${name}`)

test.each([
  ['a name', { name: 'Ada Lovelace', status: 'online' }, 'Ada Lovelace, Online', 'AL'],
  ['one letter where there is room for one', { name: 'Ada Lovelace', size: 'xs' }, 'Ada Lovelace', 'A'],
  ['alt over the name', { name: 'Ada Lovelace', alt: 'Ada' }, 'Ada', 'AL'],
  ['a blank alt falls back to the name', { name: 'Ada Lovelace', alt: ' ' }, 'Ada Lovelace', 'AL'],
  ['no name', { name: '', status: 'busy' }, 'Unknown person, Busy', ''],
  ['nor of a company', { name: '', kind: 'company' }, 'Unknown company', ''],
  ['nor of an agent', { name: '', kind: 'agent' }, 'Unknown agent', ''],
  ['a blank name and alt', { name: '  ', alt: '' }, 'Unknown person', ''],
  ['an agent has a sign', { name: 'Invoice reader', kind: 'agent' }, 'Invoice reader', ''],
  ['so has whoever is given one', { name: 'Support', icon: 'inbox' }, 'Support', ''],
])('%s', async (_, props, label, initials) => {
  view = mount(Avatar as Component, () => props)
  await settle(1)
  const root = view.root.querySelector('.ui-avatar')
  expect(root?.getAttribute('aria-label')).toBe(label)
  expect(root?.querySelector('.ui-avatar__initials')?.textContent).toBe(initials)
  expect(root?.querySelector('.ui-avatar__initials svg') !== null).toBe(initials === '')
})

test('the letters are there before the picture and after it failed; a new address tries again', async () => {
  const src = ref('/a.webp')
  view = mount(Avatar as Component, () => ({ name: 'Ada Lovelace', src: src.value }))
  await settle(1)
  const state = () => [part('disc')?.getAttribute('data-picture'), part('initials')?.textContent, part('image') !== null]
  expect(state()).toEqual(['loading', 'AL', true])
  part('image')!.dispatchEvent(new Event('error'))
  await settle(1)
  expect(state()).toEqual(['failed', 'AL', false])
  src.value = '/b.webp'
  await settle(2)
  expect(state()).toEqual(['loading', 'AL', true])
  part('image')!.dispatchEvent(new Event('load'))
  await settle(1)
  expect(state()).toEqual(['shown', 'AL', true])
})

test('a picture that stood here before is asked for at once and stands there from the start', async () => {
  const show = () => { view = mount(Avatar as Component, () => ({ name: 'Ada Lovelace', src: '/seen.webp' })) }
  show()
  expect(part('image')!.getAttribute('loading')).toBe('lazy')
  part('image')!.dispatchEvent(new Event('load'))
  await settle(1)
  view!.unmount()
  // The browser has it.
  const image = document.createElement('img').constructor.prototype as object
  const own = Object.getOwnPropertyDescriptors(image) as Record<string, PropertyDescriptor>
  Object.defineProperty(image, 'complete', { configurable: true, get: () => true })
  Object.defineProperty(image, 'naturalWidth', { configurable: true, get: () => 80 })
  try {
    show()
    await settle(1)
    expect([part('image')!.getAttribute('loading'), part('disc')!.getAttribute('data-picture')]).toEqual(['eager', 'shown'])
  } finally {
    Object.defineProperty(image, 'complete', own['complete']!)
    Object.defineProperty(image, 'naturalWidth', own['naturalWidth']!)
  }
})

test('initials: first and last word that is a name', () => {
  const all = {
    'grace': 'G', 'grace hopper': 'GH', 'anna Weber': 'AW', 'anna van der Meer': 'AM', 'Van Morrison': 'VM', 'Émile Zola Durand': 'ÉD', 'E\u0301mile Zola': 'ÉZ', '王小明': '王', 'ليلى حداد': 'ل\u200cح', 'Anna-Lena Weber': 'AW',
    'Ludwig van Beethoven': 'LB', 'van Beethoven': 'B', 'von der Leyen, Ursula': 'UL', 'Weber, Anna': 'AW',
    'Dr. Anna Weber': 'AW', 'Prof. Dr. med. Karin von Stein': 'KS', 'Dipl.-Ing. Jonas Kraus': 'JK', 'J. R. R. Tolkien': 'JT',
    '(Extern) Jonas Kraus': 'JK', 'Jonas Kraus (external)': 'JK', 'aylin.demir@example.com': 'AD',
    'Müller & Söhne GmbH & Co. KG': 'MS', 'Sundpapir ApS': 'S', 'Kestrel, Inc.': 'K', 'AG': 'A', 'Volvo AB': 'V', 'Jan van As': 'JA', 'Sven Ek': 'SE', 'Ana Sa': 'AS', '3M': '3', 'Lager 2': 'L2', '-': '', '': '',
  }
  expect(Object.fromEntries(Object.keys(all).map(name => [name, initialsOf(name)]))).toEqual(all)
})

test('a name has one ground, however it is typed, and the six are used alike', () => {
  expect(toneOf(' Mei LIN ')).toBe(toneOf('Mei Lin'))
  const count = new Map<number, number>()
  for (const first of ['Aylin', 'Jonas', 'Mei', 'Samuel', 'Ingrid', 'Paul', 'Anna', 'Bo', 'Nora', 'Tim']) for (const last of ['Demir', 'Kraus', 'Lin', 'Osei', 'Solberg', 'Weber', 'Li', 'Holt', 'Berg', 'Vogt', 'Wu', 'Kowalczyk']) {
    const tone = toneOf(`${first} ${last}`)
    count.set(tone, (count.get(tone) ?? 0) + 1)
  }
  expect([...count.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6])
  expect(Math.min(...count.values())).toBeGreaterThan(10)
})

test('the letters hold 4.5:1 on all six grounds, a sign and a number even in quiet text on the grey one, in every look and both themes', () => {
  const root = join(import.meta.dir, '..')
  const base = readFileSync(join(root, 'tokens.css'), 'utf8')
  const css = readFileSync(join(import.meta.dir, 'Avatar.vue'), 'utf8')
  const tone = /\[data-tone\] \{ background: ([^;]+);/.exec(css)![1]!
  const grey = /\.ui-avatar__disc \{[^}]*background: ([^;]+);/.exec(css)![1]!
  const low: string[] = []
  for (const preset of readdirSync(join(root, 'presets')).filter(file => file.endsWith('.css'))) {
    const tokens = readTokens(`${base}\n${readFileSync(join(root, 'presets', preset), 'utf8')}`).set('--grey', grey.replace('currentColor', 'var(--ui-muted)'))
    for (let n = 1; n <= 6; n++) tokens.set(`--tone-${n}`, tone.replace('--_tone', `--ui-chart-${n}`))
    for (const scheme of ['light', 'dark'] as Scheme[]) {
      const measure = (ink: string, ground: string, least: number, under?: string) => {
        const ratio = contrast(resolve(tokens, ink, scheme), resolve(tokens, ground, scheme, under ? resolve(tokens, under, scheme) : undefined))
        if (ratio < least) low.push(`${preset} ${scheme} ${ground} ${ratio.toFixed(2)}`)
      }
      for (let n = 1; n <= 6; n++) measure('--ui-ink', `--tone-${n}`, 4.5)
      for (const under of ['--ui-bg', '--ui-surface', '--ui-raised']) measure('--ui-muted', '--grey', 4.5, under)
    }
  }
  expect(low).toEqual([])
})

test('a disc has an edge of its own where its tone is no other than the ground: page, card, hovered, raised and chosen, in every look and both themes', () => {
  const root = join(import.meta.dir, '..')
  const base = readFileSync(join(root, 'tokens.css'), 'utf8')
  const css = readFileSync(join(import.meta.dir, 'Avatar.vue'), 'utf8')
  const tone = /\[data-tone\] \{ background: ([^;]+);/.exec(css)![1]!
  const edge = /\[data-tone\], \[data-picture="shown"\]\)::after \{[^}]*inset 0 0 0 1px ([^;]+);/.exec(css)![1]!
  const lost: string[] = []
  for (const preset of readdirSync(join(root, 'presets')).filter(file => file.endsWith('.css'))) {
    const tokens = readTokens(`${base}\n${readFileSync(join(root, 'presets', preset), 'utf8')}`).set('--edge', edge)
    for (let n = 1; n <= 6; n++) tokens.set(`--tone-${n}`, tone.replace('--_tone', `--ui-chart-${n}`))
    for (const scheme of ['light', 'dark'] as Scheme[]) for (const under of ['--ui-bg', '--ui-surface', '--ui-surface-2', '--ui-raised', '--ui-selected']) for (let n = 1; n <= 6; n++) {
      const place = resolve(tokens, under, scheme)
      const disc = resolve(tokens, `--tone-${n}`, scheme)
      const shape = Math.max(contrast(disc, place), contrast(resolve(tokens, '--edge', scheme, disc), place))
      if (shape < 1.15) lost.push(`${preset} ${scheme} tone ${n} on ${under}: ${shape.toFixed(2)}`)
    }
  }
  expect(lost).toEqual([])
})
