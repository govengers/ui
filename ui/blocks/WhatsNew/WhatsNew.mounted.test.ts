import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import { releases } from '../../../demo/src/fake/changelog'
import WhatsNew from './WhatsNew.vue'

usePopovers()
// The rest it waits for before it comes is long for a test.
const later = globalThis.setTimeout
beforeAll(() => { globalThis.setTimeout = ((run: () => void, ms?: number) => later(run, ms === 1200 ? 30 : ms)) as typeof setTimeout })
afterAll(() => { globalThis.setTimeout = later })
afterEach(() => { document.documentElement.removeAttribute('style') })

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))
const lift = (): string => document.documentElement.style.getPropertyValue('--ui-toast-lift')

function visit(seen: string | null | undefined, more: Record<string, unknown> = {}) {
  const stored: string[] = []
  const closed: string[][] = []
  const open = ref(false)
  const view = mount(WhatsNew, () => ({
    version: '2.4.1', releases, readSeen: () => seen, writeSeen: async (line: string) => { await wait(1); stored.push(line) },
    onClose: () => closed.push([...stored]), open: open.value, 'onUpdate:open': (is: boolean) => { open.value = is }, ...more,
  }))
  return { ...view, stored, closed, open }
}
const panel = ({ root }: Pick<Mounted, 'root'>): HTMLElement | null => root.querySelector('[popover]')
const button = ({ root }: Pick<Mounted, 'root'>, name: RegExp): HTMLElement => [...root.querySelectorAll('button')].find((each) => name.test(each.getAttribute('aria-label') ?? each.textContent ?? ''))!
async function arrive(seen: string, more: Record<string, unknown> = {}) {
  const view = visit(seen, more)
  await wait(60)
  await settle()
  expect(isShown(panel(view)!)).toBe(true)
  return view
}

describe('WhatsNew', () => {
  test('it comes when the page is at rest, takes no focus, and holds the toasts above it', async () => {
    const field = document.createElement('input')
    document.body.append(field)
    field.focus()
    const view = visit('2.3')
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
    await wait(60)
    await settle()
    expect(isShown(panel(view)!)).toBe(true)
    expect(document.activeElement).toBe(field)
    expect(panel(view)!.querySelector('h2')?.textContent).toBe('Saved filters')
    expect(panel(view)!.textContent).toContain('New in version 2.4, Nov 3, 2026')
    expect(panel(view)!.querySelector('a')?.getAttribute('href')).toBe('/customers')
    expect(view.root.querySelector('[role="status"]')?.textContent).toBe('New in version 2.4: Saved filters')
    expect(lift()).toContain('calc(')
    expect(view.stored).toEqual([])
    field.remove()
  })

  test('closed is seen, and stored before it says so', async () => {
    const view = await arrive('2.3')
    button(view, /Close/).click()
    await wait(5)
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
    expect(view.closed).toEqual([['2.4']])
    expect(lift()).toBe('')
  })

  test('Escape closes it only from inside', async () => {
    const view = await arrive('2.3')
    key(document.body, 'Escape')
    await settle()
    expect(isShown(panel(view)!)).toBe(true)
    button(view, /Close/).focus()
    key(document.activeElement!, 'Escape')
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
  })

  test('all of it stands in a dialog, with every version since the last visit', async () => {
    const view = await arrive('2.2')
    expect(panel(view)!.textContent).toContain('Since you were last here also: Background jobs.')
    button(view, /^\s*All 10 changes/).click()
    await wait(5)
    await settle()
    const dialog = view.root.querySelector('dialog')!
    expect(dialog.open).toBe(true)
    expect([...dialog.querySelectorAll('h3')].map((title) => title.textContent)).toEqual(['Saved filters', 'Background jobs'])
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
  })

  test('a first visit is no news, and a menu brings it back', async () => {
    const view = visit(undefined)
    await wait(60)
    await settle()
    expect(panel(view)).toBeNull()
    expect(view.stored).toEqual(['2.4'])
    view.open.value = true
    await settle()
    expect([...view.root.querySelectorAll('dialog h3')].map((title) => title.textContent)).toEqual(['Saved filters'])
  })

  test('left alone for a while it goes with the next page, before that it stays', async () => {
    const stored: string[] = []
    let router!: Router
    const view = mount(defineComponent(() => {
      router = useRouter()
      return () => h(WhatsNew, { version: '2.4.1', releases, readSeen: () => '2.3', writeSeen: (line: string) => void stored.push(line) })
    }))
    await wait(60)
    await settle()
    await router.push('/orders')
    await settle()
    expect(isShown(panel(view)!)).toBe(true)
    const clock = performance.now
    performance.now = () => clock.call(performance) + 11_000
    try {
      await router.push('/customers')
      await settle()
    } finally {
      performance.now = clock
    }
    expect(isShown(panel(view)!)).toBe(false)
    expect(stored).toEqual(['2.4'])
  })

  test('a memory that does not answer stays silent', async () => {
    const view = visit('2.3', { readSeen: () => Promise.reject(new Error('offline')) })
    await wait(60)
    await settle()
    expect(panel(view)).toBeNull()
    expect(view.stored).toEqual([])
  })
})
