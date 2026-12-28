import { afterAll, afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { key, mount, settle, until, wait, type Mounted } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import { releases } from '../../../demo/src/fake/changelog'
import { parseChangelogs } from '../../releases'
import WhatsNew from './WhatsNew.vue'

usePopovers()
// The rest it waits for before it comes is long for a test.
const later = globalThis.setTimeout
beforeAll(() => { globalThis.setTimeout = ((run: () => void, ms?: number) => later(run, ms === 1200 ? 200 : ms)) as typeof setTimeout })
afterAll(() => { globalThis.setTimeout = later })
afterEach(() => { document.documentElement.removeAttribute('style') })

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
  await until(() => isShown(panel(view)!))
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
    await until(() => isShown(panel(view)!))
    await settle()
    expect(isShown(panel(view)!)).toBe(true)
    expect(document.activeElement).toBe(field)
    expect(panel(view)!.querySelector('h2')?.textContent).toBe('Saved filters')
    expect(panel(view)!.textContent).toContain('New in version 2.4, Nov 3, 2026')
    const way = panel(view)!.querySelector('a.ui-button')
    expect([way?.textContent?.trim(), way?.getAttribute('href')]).toEqual(['Open the customers', '/customers'])
    // The name and the sentence say it: the item they come from is not there a third time.
    expect(panel(view)!.textContent).not.toContain('Save any filter')
    expect([...panel(view)!.querySelectorAll('li')].map((item) => [...item.childNodes].filter(({ nodeType }) => nodeType === 3).map(({ textContent }) => textContent).join('').trim())).toEqual(['Counts next to every facet value update live.', 'Pick the columns of every table; the choice is remembered.'])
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
    expect([...dialog.querySelectorAll('h2, h3')].map((title) => title.textContent)).toEqual(['Saved filters', 'New', 'Fixed', 'Changed', 'Security', 'Background jobs'])
    expect(dialog.textContent).toContain('Save any filter')
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
  })

  test('read from the menu before it came, it does not come any more', async () => {
    const view = visit('2.3')
    await settle()
    view.open.value = true
    await wait(60)
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
    view.open.value = false
    await wait(60)
    expect(isShown(panel(view)!)).toBe(false)
  })

  test('opened and closed again before the memory answered, it was read', async () => {
    let answer!: (line: string) => void
    const view = visit('2.3', { readSeen: () => new Promise<string>((done) => { answer = done }) })
    await settle()
    view.open.value = true
    await settle()
    view.open.value = false
    await settle()
    answer('2.3')
    await wait(60)
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
  })

  test('read in another tab while this one waited, it does not come', async () => {
    let seen = '2.3'
    const view = visit('2.3', { readSeen: () => seen })
    await settle()
    seen = '2.4'
    await wait(260)
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
  })

  test('asked once more it says nothing: nobody knows, and it does not come', async () => {
    let asked = 0
    const view = visit('2.3', { readSeen: () => ((asked += 1) === 1 ? '2.3' : Promise.reject(new Error('offline'))) })
    await wait(260)
    await settle()
    expect([asked, isShown(panel(view)!)]).toEqual([2, false])
  })

  test('when the page has something else in front by the time the memory answers, it waits', async () => {
    let asked = 0
    let answer!: (line: string) => void
    const view = visit('2.3', { readSeen: () => ((asked += 1) === 1 ? '2.3' : new Promise<string>((done) => { answer = done })) })
    await until(() => asked === 2)
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    answer('2.3')
    await settle()
    const covers = isShown(panel(view)!)
    Reflect.deleteProperty(document, 'hidden')
    expect(covers).toBe(false)
    // Free again, it is asked again and comes.
    await until(() => asked === 3)
    answer('2.3')
    await until(() => isShown(panel(view)!))
  })

  test('in another language all of it is in that language', async () => {
    const said = ref(releases)
    const view = mount(defineComponent(() => () => h(WhatsNew, { version: '2.4.1', releases: said.value, readSeen: () => '2.3', writeSeen: () => undefined })))
    await until(() => isShown(panel(view)!))
    said.value = releases.map((line) => ({ ...line, title: `${line.title}, auf Deutsch` }))
    await settle()
    expect(panel(view)!.querySelector('h2')?.textContent).toBe('Saved filters, auf Deutsch')
  })

  test('the Button leads where the words above it say, never to the thing after it', async () => {
    const { lines } = parseChangelogs({ '/changelog/2.4.md': '# 2.4 - Dark mode\n\n## 2.4.0 - 2026-11-03\n\n### Features\n- The application follows the system.\n- **Administrators:** Drafts can be handed over. [Open the drafts](/drafts)\n' })
    const view = await arrive('2.3', { releases: lines })
    expect(panel(view)!.querySelector('a.ui-button')).toBeNull()
    expect(panel(view)!.querySelector('li a')?.textContent).toBe('Open the drafts')
    expect(button(view, /All 2 changes/).dataset['variant']).toBe('secondary')
  })

  test('a link to another place on the web leaves it there, and it was seen', async () => {
    const { lines } = parseChangelogs({ '/changelog/2.4.md': '# 2.4 - A handbook\n\n## 2.4.0 - 2026-11-03\n\n### Features\n- There is a handbook. [Open it](https://example.com/handbook)\n' })
    const view = await arrive('2.3', { releases: lines })
    const link = panel(view)!.querySelector<HTMLElement>('a.ui-button')!
    link.addEventListener('click', (event) => event.preventDefault())
    link.click()
    await wait(5)
    expect(isShown(panel(view)!)).toBe(true)
    expect(view.stored).toEqual(['2.4'])
  })

  test('the menu has what came since the last visit, also when the running version only put something right', async () => {
    const { lines } = parseChangelogs({
      '/changelog/2.4.md': '# 2.4 - Repairs\n\n## 2.4.0 - 2026-11-03\n\n### Fixes\n- The list scrolls again.\n',
      '/changelog/2.3.md': '# 2.3 - Dark mode\n\n## 2.3.0 - 2026-10-03\n\n### Features\n- The application follows the system.\n',
    })
    const view = visit('2.2', { releases: lines })
    await wait(60)
    await settle()
    expect(panel(view)).toBeNull()
    view.open.value = true
    await settle()
    expect([...view.root.querySelectorAll('dialog h2, dialog h3.ui-whats-new__title')].map((title) => title.textContent)).toEqual(['Repairs', 'Dark mode'])
  })

  test('a first thing that is not for everybody says for whom', async () => {
    const { lines } = parseChangelogs({ '/changelog/2.4.md': '# 2.4 - Shared drafts\n\n## 2.4.0 - 2026-11-03\n\n### Features\n- **Administrators:** Drafts can be handed over. [Open the drafts](/drafts)\n' })
    const view = await arrive('2.3', { releases: lines })
    expect(panel(view)!.textContent).toContain('Administrators: Drafts can be handed over.')
  })

  test('a build without notes says so in the dialog', async () => {
    const view = visit(undefined, { releases: [] })
    view.open.value = true
    await settle()
    expect(view.root.querySelector('dialog')!.textContent).toContain('There are no notes about version 2.4.1.')
  })

  test('a first visit is no news, and a menu brings it back', async () => {
    const view = visit(undefined)
    await wait(260)
    await settle()
    expect(panel(view)).toBeNull()
    expect(view.stored).toEqual(['2.4'])
    view.open.value = true
    await settle()
    expect(view.root.querySelector('dialog h2')?.textContent).toBe('Saved filters')
  })

  test('the Button leads to the thing, and that is seen, too', async () => {
    const view = await arrive('2.3')
    panel(view)!.querySelector<HTMLElement>('a.ui-button')!.click()
    await wait(5)
    await settle()
    expect(isShown(panel(view)!)).toBe(false)
    expect(view.stored).toEqual(['2.4'])
  })

  test('a release without a sentence says its first new thing, and one that leads nowhere has all of it behind the Button', async () => {
    const { lines } = parseChangelogs({ '/changelog/2.4.md': '# 2.4 - Dark mode\n\n## 2.4.0 - 2026-11-03\n\n### Features\n- The application follows the system.\n' })
    const view = await arrive('2.3', { releases: lines })
    expect(panel(view)!.querySelector('p:not([class])')?.textContent).toBe('The application follows the system.')
    expect(panel(view)!.querySelector('li')).toBeNull()
    expect(panel(view)!.querySelector('a')).toBeNull()
    expect(button(view, /One change/).dataset['variant']).toBe('secondary')
  })

  test('left alone for a while it goes with the next page, before that it stays', async () => {
    const stored: string[] = []
    let router!: Router
    const view = mount(defineComponent(() => {
      router = useRouter()
      return () => h(WhatsNew, { version: '2.4.1', releases, readSeen: () => '2.3', writeSeen: (line: string) => void stored.push(line) })
    }))
    await until(() => isShown(panel(view)!))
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
    await wait(260)
    await settle()
    expect(panel(view)).toBeNull()
    expect(view.stored).toEqual([])
  })
})
