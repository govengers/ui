// A talk with Seun: it begins beside the conversation, goes on over other views, and leaves how long it was
// and the notes.
import { describe, expect, onTestFinished, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import { dismiss, toasts } from '../../../../../ui/Toast/toast'
import type { Showing } from '../../sample'
import { openSample } from '../../testing'
import { openWorkspace } from '../commands/settings'
import { walkRegions } from '../regions'
import { state } from '../state'

const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
async function press(root: ParentNode, selector: string): Promise<void> {
  root.querySelector<HTMLElement>(selector)!.click()
  await settle(12)
}
const call = async (who: string) => {
  const sample = await openSample('chat', `/d/${who}`)
  await press(sample.root, 'main [data-action=startHuddle]')
  return sample
}
/** One that slides out is still there for a moment, and nobody can press it. */
const pane = (root: ParentNode): HTMLElement | undefined => [...root.querySelectorAll<HTMLElement>('[data-huddle]')].find((each) => each.closest('[inert]') === null)

describe('a huddle', () => {
  test('calls, and Seun is there after two seconds', async () => {
    const { root, context: { clock }, router } = await call('seun')
    expect(router.currentRoute.value.fullPath).toBe('/d/seun?side=huddle')
    expect(said(pane(root))).toContain('ringing')
    clock.set(clock.now() + 3000)
    await settle(12)
    expect(pane(root)?.dataset['huddle']).toBe('running')
    expect(said(root.querySelector('.ui-call-bar__title'))).toBe('Seun Adeyi')
  })

  test('has one bar: at the foot of its pane, and elsewhere as soon as that is out of sight', async () => {
    const { root, context: { clock }, router } = await call('seun')
    clock.set(clock.now() + 3000)
    await settle(12)
    const bars = (): Element[] => [...root.querySelectorAll('.ui-call-bar')].filter((each) => each.closest('[inert]') === null)
    expect(bars().map((each) => each.closest('.ui-pane-foot') !== null)).toEqual([true])
    expect(root.querySelectorAll('.ui-pane-foot [data-action=leaveHuddle]')).toHaveLength(1)
    await router.push('/files')
    await settle(12)
    expect(bars().map((each) => each.closest('.ui-pane-foot') !== null)).toEqual([false])
  })

  test('goes on while one looks at the files, its name leads back, and the notes stay in the conversation', async () => {
    const { root, context: { clock }, router } = await call('seun')
    clock.set(clock.now() + 3000)
    await settle(12)
    const notes = root.querySelector<HTMLTextAreaElement>('[name=huddleNotes]')!
    notes.value = 'Press tour Thursday 16:00.'
    notes.dispatchEvent(new Event('input', { bubbles: true }))
    await router.push('/files')
    await settle(12)
    await press(root, '.ui-call-bar__open')
    expect(router.currentRoute.value.path).toBe('/d/seun')
    clock.set(clock.now() + 118_000)
    await press(root, '.ui-pane-foot [data-action=leaveHuddle]')
    expect(pane(root) === undefined).toBe(true)
    // No step is left in the history that shows the same conversation again.
    for (let tries = 0; tries < 50 && router.currentRoute.value.fullPath !== '/d/seun'; tries++) await new Promise((resolve) => setTimeout(resolve, 5))
    expect(router.currentRoute.value.fullPath).toBe('/d/seun')
    expect(said(root.querySelector('.call'))).toBe('Huddle, 2 minutes, Seun and youHM-204_floor-plan_rev-D.pdfPress tour Thursday 16:00.')
    await router.push('/catch-up')
    await settle(12)
    expect(said(root.querySelector('main'))).toContain('You: Huddle, 2 minutes. Press tour Thursday 16:00.')
  })

  test('goes on in the other workspace, and its name leads back into the one it belongs to', async () => {
    const { root, context: { clock }, router } = await call('seun')
    clock.set(clock.now() + 3000)
    await settle(12)
    openWorkspace({ id: 'partners' })
    await router.push('/catch-up')
    await settle(12)
    expect(document.title).toBe('Catch up - Harbour Museum partners')
    await press(root, '.ui-call-bar__open')
    expect(document.title).toBe('Seun Adeyi - Norrholt')
    expect(state.workspace).toBe('norrholt')
  })

  test('in a channel asks before it shows a private file: all its members find it there afterwards', async () => {
    const { root } = await openSample('chat', '/c/harbour-museum')
    await press(root, 'main [data-action=startHuddle]')
    await press(root, '[data-huddle] [data-action=shareInHuddle]')
    const quote = [...document.querySelectorAll<HTMLElement>('dialog[open] .ui-item')].find((row) => said(row).includes('kelder_reading-room_quote'))!
    quote.querySelector<HTMLElement>('button, a')?.click() ?? quote.click()
    await settle(20)
    expect(said([...document.querySelectorAll('dialog[open]')].at(-1))).toContain('So far only #quotes has it. It stays with the huddle in #harbour-museum: 11 people will see it, Wiebke Ohm as a guest.')
    expect(state.huddles['harbour-museum']!.file).toBeUndefined()
  })

  test('is not ended by the key that begins one in another conversation: that asks first, as its Button does', async () => {
    const { root, context: { clock }, router } = await call('seun')
    clock.set(clock.now() + 3000)
    await router.push('/c/drawings')
    await settle(12)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await settle(12)
    expect(said([...document.querySelectorAll('dialog[open]')].at(-1))).toContain('Leave the huddle with Seun Adeyi?')
    expect(Object.keys(state.huddles)).toEqual(['seun'])
    await press([...document.querySelectorAll('dialog[open]')].at(-1)!, '[data-action=startHuddle]')
    await settle(20)
    expect(Object.keys(state.huddles)).toEqual(['drawings'])
    expect(pane(root)).toBeDefined()
  })

  test('that nobody takes while one looks at something else is said once, and leaves no bar behind', async () => {
    const { root, context: { clock }, router } = await call('wiebke')
    await router.push('/files')
    clock.set(clock.now() + 6000)
    await settle(24)
    expect(state.huddles).toEqual({})
    expect(root.querySelector('.ui-call-bar')).toBeNull()
    expect(toasts.map(({ message, action }) => [message, action?.label])).toEqual([['Wiebke Ohm did not answer', 'Call again']])
    for (const { id } of [...toasts]) dismiss(id)
  })

  test('leaves the key that begins one without a use where only the list is on the screen of a phone', async () => {
    const usual = globalThis.matchMedia
    onTestFinished(() => { globalThis.matchMedia = usual })
    globalThis.matchMedia = ((media: string) => ({ media, matches: media.includes('max-width'), onchange: null, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof matchMedia
    const { root, router } = await openSample('chat', '/d/wiebke')
    expect(root.querySelector('main .chats')).toBeTruthy()
    await router.push('/chats')
    await settle(12)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await settle(12)
    expect(state.huddles).toEqual({})
  })

  test('is one stop among the parts of the screen, whose bar is the next: the keys lead round to all of them', async () => {
    const { root, context: { clock } } = await call('seun')
    clock.set(clock.now() + 3000)
    await settle(12)
    const where = (): string => { const all = [...root.querySelectorAll('[data-region], [data-pane]')].filter((part) => part.contains(document.activeElement)); const last = all.at(-1) as HTMLElement | undefined; return last?.dataset['region'] || last?.dataset['pane'] || 'bar' }
    const round = (by: 1 | -1): string[] => Array.from({ length: 4 }, () => { walkRegions(by); return where() })
    ;(document.activeElement as HTMLElement | null)?.blur()
    expect(round(1)).toEqual(['conversations', 'main', 'side', 'bar'])
    expect(round(1)[0]).toBe('conversations')
    expect(round(-1).at(-1)).toBe('bar')
  })

  test('that nobody takes offers a message instead', async () => {
    const { root, context: { clock } } = await call('wiebke')
    clock.set(clock.now() + 6000)
    await settle(12)
    expect(said(root.querySelector('[data-pane=side] h2'))).toBe('Wiebke Ohm did not answer')
    await press(root, '[data-huddle] button')
    expect(Object.keys(state.huddles)).toEqual([])
    expect(document.activeElement?.tagName).toBe('TEXTAREA')
  })

  test('without a connection connects again, and its clock stands', async () => {
    const { root, context: { clock, show } } = await call('seun')
    clock.set(clock.now() + 5000)
    await settle(12)
    ;(show as Ref<Showing>).value = 'offline' // what the bar of the samples does
    await settle(12)
    const bar = (): string => said(root.querySelector('.ui-call-bar'))
    const lost = bar()
    expect(lost).toContain('Reconnecting')
    clock.set(clock.now() + 20_000)
    await settle(12)
    expect(bar()).toBe(lost)
  })
})
