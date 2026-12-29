// Banner mounted: it closes by itself, says so, and hands the focus on; the region that is read out
// stays while it is closed. jsdom runs no transition, so a leaving one is still there: it counts as
// gone once it is inert.
import { expect, spyOn, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { h, ref } from 'vue'
import { contrast, readTokens, resolve, withoutSupports, type Scheme } from '../../scripts/contrast-core'
import { mount, settle } from '../../scripts/test/mount'
import Button from '../Button/Button.vue'
import Banner from './Banner.vue'

const button = (root: HTMLElement, name: string) => [...root.querySelectorAll('button')].find(each => (each.getAttribute('aria-label') ?? each.textContent)?.trim() === name)!
/** What a person can still see and press of it. */
const shown = (root: HTMLElement) => root.querySelector('.ui-banner__fold:not([inert])') !== null

test('what went wrong interrupts, the rest waits, and one that was always there says nothing', () => {
  const role = (props: Record<string, unknown>) => mount(Banner, () => props, { default: () => 'x' }).root.firstElementChild!.getAttribute('role')
  expect(role({ variant: 'danger' })).toBe('alert')
  expect(role({ variant: 'warning' })).toBe('status')
  expect(role({ variant: 'danger', live: 'polite' })).toBe('status')
  expect(role({ live: 'off' })).toBeNull()
})

test('the X closes it without help from the page and tells it', async () => {
  const dismissed: string[] = []
  const { root } = mount(Banner, () => ({ dismissible: true, title: 'Maintenance tonight', onDismiss: () => dismissed.push('dismiss') }))
  expect(shown(root)).toBe(true)
  await settle() // Vue drops a click of the millisecond in which its listener was attached
  button(root, 'Close').click()
  await settle()
  expect(shown(root)).toBe(false)
  expect(dismissed).toEqual(['dismiss'])
})

test('closed, the region stays for the next words', async () => {
  const open = ref(false)
  const { root } = mount(Banner, () => ({ open: open.value }), { default: () => 'Try again' })
  const region = root.querySelector('[role="status"]')!
  expect(region.textContent).toBe('')
  open.value = true
  await settle()
  expect(region.isConnected).toBe(true)
  expect(region.textContent).toContain('Try again')
})

test('one that is there with the page stands still, one that comes later makes room, also with v-if', async () => {
  const coming = (root: HTMLElement) => /enter-active/.test(root.querySelector('.ui-banner__fold')!.className)
  expect(coming(mount(Banner, () => ({}), { default: () => 'Maintenance tonight' }).root)).toBe(false)
  const failed = ref(false)
  const { root } = mount(() => h('main', [failed.value ? h(Banner, null, { default: () => 'Try again' }) : null]))
  await settle(1)
  failed.value = true
  await Promise.resolve(); await Promise.resolve()
  expect(coming(root)).toBe(true)
})

/** A banner between two Buttons, the way a page has it. */
function page(open: () => boolean, byIf: boolean) {
  return mount(() => h('main', [
    h(Button, null, { default: () => 'Before' }),
    byIf && !open() ? null : h(Banner, { ...byIf ? {} : { open: open() }, dismissible: true }, { default: () => 'x', action: () => h(Button, null, { default: () => 'Try again' }) }),
    h('p', [h(Button, null, { default: () => 'After' })]),
  ])).root
}

for (const byIf of [false, true]) {
  test(`the focus that was in it goes to what follows (${byIf ? 'v-if' : 'open'})`, async () => {
    const open = ref(true)
    const root = page(() => open.value, byIf)
    button(root, 'Try again').focus()
    open.value = false
    await settle()
    expect(document.activeElement!.textContent!.trim()).toBe('After')
  })
}

test('focus elsewhere stays; on a touch screen it passes over the field that would open the keyboard', async () => {
  const open = ref(true)
  const root = page(() => open.value, false)
  root.querySelector('p')!.prepend(document.createElement('input'))
  button(root, 'Before').focus()
  open.value = false
  await settle()
  expect(document.activeElement).toBe(button(root, 'Before'))

  const coarse = spyOn(globalThis, 'matchMedia').mockImplementation((query) => ({ matches: query === '(pointer: coarse)' }) as MediaQueryList)
  open.value = true
  await settle()
  button(root, 'Close').focus()
  open.value = false
  await settle()
  expect(document.activeElement!.textContent!.trim()).toBe('After')
  coarse.mockRestore()
})

test('the words, the quiet ones and the sign are read on every ground as it is painted, on a card and on the page, in every look and both themes, also where no colour is made from another', () => {
  const root = join(import.meta.dir, '..')
  const read = (...path: string[]) => readFileSync(join(root, ...path), 'utf8')
  const drawn = [...read('Banner', 'Banner.vue').matchAll(/\[data-variant="(\w+)"\] \{ --_sign: ([^;]+); --_ground: ([^;]+); \}/g)].map(([, variant, sign, ground]) => ({ variant, sign: sign!, ground: ground! }))
  expect(drawn).toHaveLength(4)
  const low: string[] = []
  for (const preset of readdirSync(join(root, 'presets'))) for (const browser of [(css: string) => css, withoutSupports]) for (const { variant, sign, ground } of drawn) {
    const tokens = readTokens(browser(`${read('tokens.css')}\n${read('presets', preset)}`))
    // A look that lights the title instead tints nothing.
    const tint = 1 - Number(tokens.get('--ui-banner-lit'))
    tokens.set('--sign', sign).set('--tint', ground.replace(/calc\((\d+)% \* var\(--_tint\)\)/g, (_, share: string) => `${Number(share) * tint}%`))
    for (const scheme of ['light', 'dark'] as Scheme[]) for (const place of ['--ui-surface', '--ui-bg']) {
      const own = tokens.get('--ui-banner-scheme') === 'dark' ? 'dark' : scheme
      const painted = resolve(tokens, '--tint', own, resolve(tokens, '--ui-banner-ground', own, resolve(tokens, place, scheme)))
      for (const [ink, least] of [['--ui-ink', 4.5], ['--ui-ink-2', 4.5], ['--sign', 3]] as const) {
        const ratio = contrast(resolve(tokens, ink, own), painted)
        if (ratio < least) low.push(`${preset} ${scheme} ${variant} on ${place}: ${ink} ${ratio.toFixed(2)}`)
      }
    }
  }
  expect(low).toEqual([])
})
