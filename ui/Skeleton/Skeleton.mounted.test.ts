// Skeleton mounted: what assistive technology gets while something loads, and that the result fades in
// only for somebody who saw the placeholder. Its opacity says that; jsdom runs no animation, so it is
// given here.
import { afterEach, expect, spyOn, test, type Mock } from 'bun:test'
import { readFileSync } from 'node:fs'
import { h, ref } from 'vue'
import { mount, settle } from '../../scripts/test/mount'
import Skeleton from './Skeleton.vue'

let style: Mock<typeof getComputedStyle> | undefined
afterEach(() => style?.mockRestore())
function opacity(value: string): void {
  const real = globalThis.getComputedStyle
  style = spyOn(globalThis, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const computed = real(element, pseudo)
    return element.classList.contains('ui-skeleton') ? new Proxy(computed, { get: (target, name) => name === 'opacity' ? value : Reflect.get(target, name) }) : computed
  })
}

test('a placeholder alone is hidden from assistive technology and has as many lines as asked for', () => {
  const { root } = mount(Skeleton, () => ({ lines: 3 }))
  expect(root.firstElementChild!.getAttribute('aria-hidden')).toBe('true')
  expect(root.querySelectorAll('.ui-skeleton__line').length).toBe(3)
  expect(root.querySelector('[aria-busy]')).toBeNull()
})

test('every shape draws as many as it is told', () => {
  for (const [shape, part] of [['row', 'row'], ['card', 'card'], ['figure', 'figure']] as const) {
    const view = mount(Skeleton, () => ({ shape, count: 4 }))
    expect(view.root.querySelectorAll(`.ui-skeleton__${part}`).length, shape).toBe(4)
    view.unmount()
  }
})

async function load(shown: string) {
  opacity(shown)
  const loading = ref(true)
  const { root } = mount(Skeleton, () => ({ loading: loading.value, shape: 'row', count: 2 }), { default: () => h('p', 'Halvorsen Timber') })
  const holder = root.firstElementChild!
  expect(holder.getAttribute('aria-busy')).toBe('true')
  expect(holder.textContent).toBe('Loading')
  loading.value = false
  await Promise.resolve()
  await Promise.resolve()
  return holder
}

test('the result of a placeholder somebody saw fades in over it', async () => {
  const holder = await load('0.8')
  expect(holder.getAttribute('aria-busy')).toBe('false')
  expect(holder.querySelector('.ui-skeleton-holder__result')!.className).toContain('ui-skeleton-enter-active')
  expect(holder.querySelector('p')!.textContent).toBe('Halvorsen Timber')
})

test('a quick answer is simply there: no fade, and the placeholder is gone at once', async () => {
  const holder = await load('0')
  expect(holder.querySelector('.ui-skeleton-holder__result')!.className).toBe('ui-skeleton-holder__result')
  await settle(1)
  expect(holder.querySelector('.ui-skeleton')).toBeNull()
})

test('no page measures a bar by the screen: it stands in a column, a margin or a card, and would run out of it', () => {
  const root = `${import.meta.dir}/../..`
  const wide = ['pages', 'demo/src', 'ui'].flatMap(folder => [...new Bun.Glob(`${folder}/**/*.vue`).scanSync(root)].filter(file => /<Skeleton[^>]*\d(vw|dvw|vi)\b/.test(readFileSync(`${root}/${file}`, 'utf8'))))
  expect(wide).toEqual([])
})

test('loaded anew it keeps the focus that was in the result, and gives it to what comes', async () => {
  const loading = ref(false)
  const rows = ref(false)
  const { root } = mount(() => h('main', [h('button', 'Before'), h(Skeleton, { loading: loading.value }, { default: () => rows.value ? h('a', { href: '#1' }, '2026-0417') : h('button', 'Try again') }), h('button', 'After')]))
  await settle()
  const holder = root.querySelector('.ui-skeleton-holder')!
  holder.querySelector('button')!.focus()
  loading.value = true
  await settle()
  expect(document.activeElement).toBe(holder)
  rows.value = true
  loading.value = false
  await settle()
  expect(document.activeElement!.textContent).toBe('2026-0417')
})

test('loaded once more after a placeholder somebody saw, the old result is gone at once: nothing in it can be reached', async () => {
  const loading = ref(true)
  const { root } = mount(Skeleton, () => ({ loading: loading.value }), { default: () => h('button', 'Try again') })
  root.querySelector<HTMLElement>('.ui-skeleton')!.style.opacity = '1'
  loading.value = false
  await settle()
  expect(root.querySelector('button')).not.toBeNull()
  loading.value = true
  await settle(1)
  expect(root.querySelector('button')).toBeNull()
})
