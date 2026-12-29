import { describe, expect, test } from 'bun:test'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import { calls, live, type Notification } from '../../../demo/src/fake/api'
import { toasts } from '../../Toast/toast'
import NotificationInbox from './NotificationInbox.vue'

usePopovers()

const wide = (): Record<string, unknown> => ({
  target: live.notifications, count: live.notificationCount, needsYou: ({ open }: Notification) => open, signs: ({ by }: Notification) => ({ by: by ? { name: by } : undefined }),
  markRead: calls.markNotificationRead, markUnread: calls.markNotificationUnread, markAllRead: calls.markAllNotificationsRead,
})
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: Element | null | undefined): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2))
  expect(element ?? null).not.toBeNull()
  ;(element as HTMLElement).focus()
  ;(element as HTMLElement).click()
  await settle()
}
const bell = ({ root }: Mounted): HTMLElement => root.querySelector('button')!
const panel = ({ root }: Mounted): HTMLElement => root.querySelector('[popover]')!
const titles = (view: Mounted): string[] => [...panel(view).querySelectorAll('li[data-row] .ui-inbox-row__title')].map((title) => title.textContent ?? '')
const action = (view: Mounted, name: string): HTMLElement[] => [...panel(view).querySelectorAll<HTMLElement>(`[data-action="${name}"]`)]
const notice = (id: string): Notification => ({ id, title: `Order ${id} was paid`, body: null, route: '/orders/1', kind: 'payment', by: null, open: false, due: null, createdAt: new Date().toISOString(), readAt: null })
async function open(props: () => Record<string, unknown> = wide): Promise<Mounted> {
  const view = mount(NotificationInbox, props)
  await settle(6)
  await press(bell(view))
  expect(isShown(panel(view))).toBe(true)
  return view
}

describe('NotificationInbox', () => {
  test('the bell counts what waits and names the rest; reading does not settle it', async () => {
    const view = await open()
    expect(bell(view).getAttribute('aria-label')).toBe('Notifications, 2 wait for you, 3 unread')
    expect(view.root.querySelector('.ui-inbox__count')?.textContent).toBe('2')
    await press(action(view, 'markAllNotificationsRead')[0])
    expect(bell(view).getAttribute('aria-label')).toBe('Notifications, 2 wait for you')
    expect(view.root.querySelector('.ui-inbox__count')?.textContent).toBe('2')
    for (const { id } of view.engine.store.tables.notifications) view.engine.store.update('notifications', id, { open: false })
    await settle(4)
    expect(bell(view).getAttribute('aria-label')).toBe('Notifications')
    expect(view.root.querySelector('.ui-inbox__count')).toBeNull()
  })

  test('without a word about what waits, the number is what is unread', async () => {
    const view = await open(() => ({ ...wide(), needsYou: undefined }))
    expect(view.root.querySelector('.ui-inbox__count')?.textContent).toBe('3')
  })

  test('the first row has the focus, the arrows go on, and a press leads there, marks it and closes', async () => {
    const view = await open()
    const links = [...panel(view).querySelectorAll<HTMLElement>('a[href]')]
    expect(document.activeElement).toBe(links[0]!)
    key(links[0]!, 'ArrowDown')
    expect(document.activeElement).toBe(links[1]!)
    key(links[1]!, 'ArrowUp')
    const { id } = view.engine.store.tables.notifications.find(({ title }) => title === titles(view)[0])!
    await press(links[0])
    expect(isShown(panel(view))).toBe(false)
    expect(document.activeElement).toBe(bell(view))
    expect(view.engine.store.tables.notifications.find((row) => row.id === id)?.readAt).not.toBeNull()
  })

  test('from way to way over a row that leads nowhere, which is reached at its mark, and from mark to mark', async () => {
    const view = mount(NotificationInbox, wide)
    const second = view.engine.store.tables.notifications.filter(({ open }) => open)[0]!
    view.engine.store.update('notifications', second.id, { route: null })
    await settle(6)
    await press(bell(view))
    const rows = [...panel(view).querySelectorAll<HTMLElement>('li[data-row]')]
    const at = (): string => `${rows.findIndex((row) => row.contains(document.activeElement))} ${document.activeElement?.localName}`
    const go = (name: string): string => { key(document.activeElement!, name); return at() }
    expect([at(), go('ArrowDown'), go('ArrowDown'), go('ArrowUp'), go('ArrowUp')]).toEqual(['0 a', '1 button', '2 a', '1 button', '0 a'])
    rows[0]!.querySelector('button')!.focus()
    expect([go('ArrowDown'), go('ArrowDown'), go('Home')]).toEqual(['1 button', '2 button', '0 button'])
  })

  test('where nothing can be marked as unread the mark goes, and the focus stays in its row', async () => {
    const view = await open(() => ({ ...wide(), markUnread: undefined }))
    const row = panel(view).querySelector('li[data-row]')!
    await press(row.querySelector('button'))
    expect(row.querySelector('button')).toBeNull()
    expect(document.activeElement).toBe(row.querySelector('a')!)
  })

  test('opened in another tab, the panel stays', async () => {
    const view = await open()
    const link = panel(view).querySelector('a[href]')!
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }))
    await settle()
    expect(isShown(panel(view))).toBe(true)
    expect(bell(view).getAttribute('aria-label')).toContain('2 unread')
  })

  test('one press marks a row as read, the next as unread, and the keys stay on it', async () => {
    const view = await open()
    const first = action(view, 'markNotificationRead')[0]!
    await press(first)
    expect(first.getAttribute('data-action')).toBe('markNotificationUnread')
    expect(document.activeElement).toBe(first)
    expect(bell(view).getAttribute('aria-label')).toContain('2 unread')
    await press(first)
    expect(bell(view).getAttribute('aria-label')).toContain('3 unread')
  })

  test('all read, and all of it taken back in the same place', async () => {
    const view = await open()
    const [all] = action(view, 'markAllNotificationsRead')
    await press(all)
    expect(all!.textContent).toContain('Undo')
    expect(all!.dataset['action']).toBe('markNotificationUnread')
    // The second half of a double click does not take it back.
    await press(all)
    expect(bell(view).getAttribute('aria-label')).toBe('Notifications, 2 wait for you')
    await new Promise((resolve) => setTimeout(resolve, 520))
    await press(all)
    expect(bell(view).getAttribute('aria-label')).toBe('Notifications, 2 wait for you, 3 unread')
    expect(all!.textContent).toContain('Mark all as read')
  })

  test('what comes in while somebody reads moves no row until it is asked for', async () => {
    const view = await open()
    const before = titles(view)
    view.engine.store.insert('notifications', notice('SO-1'))
    await settle(4)
    expect(titles(view)).toEqual(before)
    expect(bell(view).getAttribute('aria-label')).toContain('4 unread')
    expect(view.root.querySelector('[role="status"]')?.textContent).toBe('New notification: Order SO-1 was paid')
    await press([...panel(view).querySelectorAll('button')].find((button) => button.textContent?.trim() === '1 new'))
    expect(titles(view)).toContain('Order SO-1 was paid')
    expect(document.activeElement?.textContent).toContain('Order SO-1 was paid')
  })

  test('what came meanwhile comes in when all are marked: nothing is read that nobody could see', async () => {
    const view = await open()
    view.engine.store.insert('notifications', notice('SO-1'))
    await settle(4)
    expect(titles(view)).not.toContain('Order SO-1 was paid')
    await press(action(view, 'markAllNotificationsRead')[0])
    expect(titles(view)).toContain('Order SO-1 was paid')
    expect(bell(view).getAttribute('aria-label')).not.toContain('unread')
  })

  test('what waits is never left out because newer news came after it', async () => {
    const view = mount(NotificationInbox, () => ({ ...wide(), limit: 2 }))
    for (let n = 0; n < 5; n += 1) view.engine.store.insert('notifications', notice(`SO-${n}`))
    await settle(6)
    await press(bell(view))
    await settle(20)
    expect(panel(view).querySelectorAll('[data-waits] li[data-row]')).toHaveLength(2)
  })

  test('only news: no older page is loaded for what waits, for nobody has said what that is', async () => {
    const view = mount(NotificationInbox, () => ({ ...wide(), needsYou: undefined, limit: 2 }))
    view.engine.store.insert('notifications', notice('n1'))
    await settle(6)
    await press(bell(view))
    await settle(6)
    expect(titles(view)).toHaveLength(2)
  })

  test('settled by somebody else, the request goes to its day and keeps the focus; gone altogether, the next one has it', async () => {
    const view = await open()
    const first = titles(view)[0]!
    expect(document.activeElement?.textContent).toContain(first)
    const { id } = view.engine.store.tables.notifications.find(({ title }) => title === first)!
    view.engine.store.update('notifications', id, { open: false })
    await settle(4)
    expect(titles(view)[0]).not.toBe(first)
    expect([document.activeElement?.localName, document.activeElement?.textContent?.includes(first)]).toEqual(['a', true])
    view.engine.store.remove('notifications', id)
    await settle(4)
    expect(document.activeElement?.closest('li[data-row]')).not.toBeNull()
  })

  test('the heading of what waits says the number of the bell', async () => {
    const view = await open()
    expect(panel(view).querySelector('h3')!.textContent).toBe('Waiting for you 2')
    expect(view.root.querySelector('.ui-inbox__count')!.textContent).toBe('2')
  })

  test('older ones on request, and the first of them has the focus', async () => {
    const view = await open(() => ({ ...wide(), limit: 5 }))
    const before = titles(view).length
    const more = (): HTMLElement | undefined => [...panel(view).querySelectorAll('button')].find((button) => button.textContent?.includes('Show older'))
    await press(more())
    await settle(6)
    expect(titles(view).length).toBeGreaterThan(before)
    expect(document.activeElement?.closest('li[data-row]')).toBe(panel(view).querySelectorAll('li[data-row]')[before]!)
    expect(more()).toBeUndefined()
    expect(titles(view)).toHaveLength(6)
  })

  test('a mark that is refused says so in words, below the rows and outside of what scrolls', async () => {
    const view = await open()
    const before = titles(view)
    view.engine.show('refuse')
    await press(action(view, 'markNotificationRead')[0])
    const foot = panel(view).querySelector('.ui-popover__actions')!
    expect(foot.querySelector('[role="alert"]')?.textContent).toContain('Something went wrong on the server')
    expect(panel(view).textContent).not.toContain('internal')
    expect(panel(view).querySelector('.ui-popover__body [role="alert"]')).toBeNull()
    expect(titles(view)).toEqual(before)
  })

  test('refused after the press led away, a toast says it: nobody looks into the closed panel', async () => {
    const view = await open()
    view.engine.show('refuse')
    const [title] = titles(view)
    await press(panel(view).querySelector('li[data-row] a'))
    await settle(4)
    expect(isShown(panel(view))).toBe(false)
    expect(toasts.map(({ message, detail }) => [message, detail])).toEqual([[`“${title}” is still unread`, expect.stringContaining('Something went wrong on the server')]])
    toasts.splice(0)
  })

  test('where the first row leads nowhere, its mark has the focus, and not what marks all of them', async () => {
    const view = mount(NotificationInbox, wide)
    for (const { id } of view.engine.store.tables.notifications) view.engine.store.update('notifications', id, { route: null })
    await settle(6)
    await press(bell(view))
    expect(document.activeElement?.closest('li[data-row]')).toBe(panel(view).querySelector('li[data-row]'))
  })

  test('the way to all of them stays in sight, whatever is loaded', async () => {
    const view = await open(() => ({ ...wide(), to: '/notifications', limit: 3 }))
    const way = [...panel(view).querySelectorAll('a')].find(({ textContent }) => textContent?.trim() === 'All notifications')
    expect(way?.closest('.ui-popover__actions')).toBeTruthy()
    expect(way?.closest('.ui-popover__body') ?? null).toBeNull()
  })

  test('nothing there says what will stand there', async () => {
    const view = mount(NotificationInbox, wide)
    for (const { id } of [...view.engine.store.tables.notifications]) view.engine.store.remove('notifications', id)
    await settle(6)
    await press(bell(view))
    expect(panel(view).textContent).toContain('No notifications')
    expect(action(view, 'markAllNotificationsRead')).toHaveLength(0)
  })
})
