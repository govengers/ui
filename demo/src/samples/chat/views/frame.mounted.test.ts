// The frame around every view: the bar stands still from view to view, and the menus in it say what a choice does.
import { describe, expect, test } from 'bun:test'
import { rulesOf } from '../commands/settings'
import { state } from '../state'
import { answered, labelled, open, press, said, withoutWaiting } from './hands'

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
    expect(items.map(said)).toEqual(['Norrholt4 conversations wait', 'Harbour Museum partners1 conversation waits'])
    expect(items.map((item) => item.getAttribute('aria-checked'))).toEqual(['true', 'false'])
    await press(items[1])
    expect(state.workspaces[state.workspace]!.name).toBe('Harbour Museum partners')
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
