// A channel and its threads: the address says what is open, a thread stands beside its channel, what a
// thread led to stands under its first message, and who may not write is told so.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import { shortcuts } from '../../../../../ui/shortcuts'
import { openSample } from '../../testing'
import { state } from '../state'

const open = (path: string, options: Parameters<typeof openSample>[2] = {}) => openSample('chat', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** A pane that slides out is still there for a moment, and nobody can press it. */
const talks = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('section.talk')].filter((talk) => talk.closest('[inert]') === null)
/** The question about the pane, asked in a thread of the museum's channel. */
const question = () => Object.values(state.messages).find(({ decision }) => decision?.of === state.me)!

describe('a channel', () => {
  test('is the page, with its name and what is new; its entry in the list is the current one', async () => {
    const { root } = await open('/c/harbour-museum')
    expect(root.querySelector('[data-page="chat.channel"]')).toBeTruthy()
    expect(said(root.querySelector('main h1'))).toContain('harbour-museum')
    expect(document.title).toStartWith('#harbour-museum')
    expect(talks(root)).toHaveLength(1)
    expect(root.querySelector('a[aria-current="page"][href$="/c/harbour-museum"]')).toBeTruthy()
  })

  test('opens a thread beside it, and Escape closes it again', async () => {
    const { root, router } = await open('/c/harbour-museum')
    const thread = question().thread!
    await router.push(`/c/harbour-museum/t/${thread}`)
    await settle(12)
    expect(root.querySelector('[data-page="chat.thread"]')).toBeTruthy()
    expect(talks(root)).toHaveLength(2)
    expect(said(talks(root)[1]!.querySelector('h2'))).toBe('Showcase 7: side panel cracked in transit')
    // Two tabs of one channel are told apart by the thread that is open.
    expect(document.title).toStartWith('Showcase 7: side panel cracked in transit, #harbour-museum - ')
    const title = talks(root)[1]!.querySelector<HTMLElement>('h2')!
    title.focus()
    title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
    await settle(12)
    expect(talks(root)).toHaveLength(1)
    expect(router.currentRoute.value.path).toBe('/c/harbour-museum')
    expect(document.title).toStartWith('#harbour-museum')
  })

  test.each([
    ['tender-archive-2026', 'This channel is archived.'],
    ['all-hands', 'Elin Strand posts here.'],
  ])('%s has no field to write in and says why', async (id, why) => {
    const { root } = await open(`/c/${id}`)
    expect(root.querySelector('section.talk textarea')).toBeNull()
    expect(said(talks(root)[0])).toContain(why)
  })
})

describe('a file', () => {
  test('that can be shown opens large, with who sent it and whether it is still valid', async () => {
    const { root } = await open('/c/drawings')
    root.querySelector<HTMLElement>('[data-lightbox="f2"] button')!.click()
    await settle(12)
    const large = document.querySelector('.ui-lightbox')!
    expect(said(large)).toContain('HM-204_floor-plan_rev-C.pdf')
    await new Promise((resolve) => setTimeout(resolve, 2))
    large.querySelector<HTMLElement>('button[aria-label="Details"]')!.click()
    await settle(8)
    expect(said(large)).toContain('Matteo Brisk')
    expect(said(large)).toContain('Replaced by rev D')
  })
})

describe('an address', () => {
  test('of a conversation nobody has says so and leads back to what waits', async () => {
    const { root } = await open('/c/not-there')
    expect(said(root.querySelector('main'))).toContain('There is no such conversation')
    expect(root.querySelector('main a[href$="/catch-up"]')).toBeTruthy()
  })
  test('of a direct conversation has the name of the person', async () => {
    const { root } = await open('/d/seun')
    expect(root.querySelector('[data-page="chat.direct"]')).toBeTruthy()
    expect(said(root.querySelector('main h1'))).toBe('Seun Adeyi')
  })
})

test.each(['/catch-up', '/c/workshop/t/w1'])('the overview of the keys says each one once on %s', async (path) => {
  await open(path)
  for (const { group, shortcuts: list } of shortcuts.value) expect([group, list.length]).toEqual([group, new Set(list.map(({ label }) => label)).size])
  // One moves in the list of Catch up with the arrows and J, K: that stands in one place, too.
  const keys = shortcuts.value.flatMap(({ shortcuts: list }) => list.map(({ keys: one }) => [one].flat()))
  expect(keys.filter((each) => (each as string[]).includes('j')).length).toBeLessThan(2)
})
