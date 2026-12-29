// The frame around every view: the bar stands still from view to view, and the menus in it say what a choice does.
import { describe, expect, test } from 'bun:test'
import { toasts } from '../../../../../ui/Toast/toast'
import { huddle } from '../commands/huddle'
import { rulesOf } from '../commands/settings'
import { state } from '../state'
import { answered, key, labelled, open, press, said, type, withoutWaiting } from './hands'

withoutWaiting()
/** The entries of the menu a button opens, without those of the menus behind them. */
const entries = (root: ParentNode, trigger: HTMLElement): HTMLElement[] => [...(trigger.closest('.ui-menu') ?? root).querySelectorAll<HTMLElement>('[role^="menuitem"]')]

describe('the frame', () => {
  test('in a look with its areas in the bar, brand and areas stand at the same place on every view', async () => {
    const { root, router } = await open('/files', { look: 'paper' })
    const shell = root.querySelector('.ui-app-shell')!
    expect(shell.getAttribute('data-layout')).toBe('top')
    expect(shell.hasAttribute('data-wide-bar')).toBe(true)
    await router.push('/channels')
    expect(shell.hasAttribute('data-wide-bar')).toBe(true)
  })

  test('the workspaces say how many conversations wait in each, and one is chosen', async () => {
    const { root } = await open('/files')
    const trigger = root.querySelector<HTMLElement>('.workspace')!
    await press(trigger)
    const items = entries(root, trigger)
    expect(items.map(said)).toEqual(['Norrholt4 waiting', 'Harbour Museum partners1 waiting'])
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    await press(items[1])
    expect(state.workspaces[state.workspace]!.name).toBe('Harbour Museum partners')
  })

  test('Back leads into the workspace the open conversation belongs to', async () => {
    const { root, router } = await open('/catch-up?open=p1')
    const trigger = root.querySelector<HTMLElement>('.workspace')!
    await press(trigger)
    await press(entries(root, trigger)[1])
    expect(state.workspace).not.toBe('norrholt')
    router.back()
    await answered()
    expect(router.currentRoute.value.query['open']).toBe('p1')
    expect(state.workspace).toBe('norrholt')
  })

  test('Back leads into the workspace one was in, also where the address does not say whose it is', async () => {
    const { root, router } = await open('/files')
    const trigger = root.querySelector<HTMLElement>('.workspace')!
    await press(trigger)
    await press(entries(root, trigger)[1])
    expect([router.currentRoute.value.path, state.workspace]).toEqual(['/catch-up', 'partners'])
    expect(history.state.workspace).toBe('partners')
    // The browser brings the state of the entry back with it.
    history.replaceState({ ...history.state, workspace: 'norrholt' }, '')
    router.back()
    await answered()
    expect([router.currentRoute.value.path, state.workspace]).toEqual(['/files', 'norrholt'])
  })

  test('the shortcut calls whom the Button on the screen calls: in Catch up, too, and nobody where there is none', async () => {
    const { router } = await open('/catch-up?open=seun')
    const call = async (): Promise<void> => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true })); await answered() }
    await router.push('/files')
    await call()
    expect(huddle()).toBeUndefined()
    await router.push('/catch-up?open=seun')
    await answered()
    await call()
    expect(huddle()?.id).toBe('seun')
  })

  test('in the search over everything what changes something is not begun by a stray Enter, and the files say how many there are', async () => {
    const { root, router } = await open('/files')
    await press(root.querySelector<HTMLElement>('[data-action=openSearch]'))
    const input = root.ownerDocument.querySelector<HTMLInputElement>('.ui-command-palette input')!
    await type(input, 'busy')
    await key('Enter', input)
    expect(state.people[state.me]!.presence).toBe('online')
    await type(input, 'pdf')
    const all = [...document.querySelectorAll<HTMLElement>('.ui-command-palette [role=option]')].find((option) => said(option).startsWith('Show all'))
    await press(all)
    expect(router.currentRoute.value.fullPath).toBe('/files?q=pdf')
    expect(said(all)).toBe(`Show all ${root.querySelectorAll('main tr.ui-table__row').length}`)
  })

  test('the list says presence, what is private and what the number counts to who does not see it', async () => {
    const { root } = await open('/files')
    const heard = (path: string): string => { const copy = root.querySelector(`.ui-app-shell__list a[href$="${path}"]`)!.cloneNode(true) as HTMLElement; for (const each of copy.querySelectorAll('[aria-hidden=true]')) each.remove(); return said(copy) }
    expect(heard('/d/seun')).toBe('Seun AdeyiUnreadOnline, 2 for you')
    expect(heard('/c/quotes')).toBe('quotesPrivate')
  })

  test('what the server refuses is said, and one stays where one is', async () => {
    const { root, router } = await open('/files', { show: 'refuse' })
    const busy = [...root.querySelectorAll<HTMLElement>('.ui-app-shell__side [role="menuitem"], .ui-app-shell__top [role="menuitem"]')].find((item) => said(item).startsWith('Show me as busy'))
    await press(busy)
    expect(toasts.at(-1)?.variant).toBe('danger')
    expect(state.people[state.me]!.presence).toBe('online')
    expect(router.currentRoute.value.path).toBe('/files')
  })

  test('a pause is one entry with the times behind it, and while it lasts the way back', async () => {
    const { root } = await open('/files')
    const named = (name: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('.ui-app-shell__side [role="menuitem"], .ui-app-shell__top [role="menuitem"]')].filter((item) => said(item).startsWith(name))
    expect(named('Pause')).toHaveLength(1)
    await press(named('Pause')[0])
    await press(named('Until 09:22')[0])
    expect(rulesOf().pausedUntil).toBeTruthy()
    await answered()
    expect(named('Pause')).toHaveLength(0)
    await press(named('Resume notifications')[0])
    expect(rulesOf().pausedUntil).toBeUndefined()
    expect(labelled(document, 'Undo')).toBeTruthy()
  })
})
