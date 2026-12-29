// SettingsPage mounted (D69): what is typed is seen in the email before it is saved, edits outlive a look
// at another part, a choice of appearance is worn at once, and only the right name deletes the workspace.
import { afterEach, expect, test } from 'bun:test'
import { h, nextTick, reactive, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { company } from '../../demo/src/fake/people'
import { createFakeEngine } from '../../demo/src/fake/engine'
import { starter } from '../../demo/src/fake/starter'
import { mount, settle, until, type Mounted, type StarterEngine } from '../../scripts/test/mount'
import { toasts } from '../../ui/Toast/toast'
import { useTheme } from '../../ui/theme'
import SettingsPage from './SettingsPage.vue'

let view: Mounted | undefined
let locale: Ref<string> | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

async function open(props: Record<string, unknown> = {}, prepare?: (engine: StarterEngine) => void): Promise<{ root: HTMLElement; props: Record<string, unknown> }> {
  const own = reactive<Record<string, unknown>>({ tab: 'company', ...props })
  const engine = createFakeEngine(starter, { latency: 0 })
  prepare?.(engine)
  view = mount({ setup() { locale = useI18n({ useScope: 'global' }).locale as Ref<string>; return () => h(SettingsPage, { ...own }) } }, () => ({}), {}, engine)
  await settle()
  return { root: view.root, props: own }
}
const at = <Found extends HTMLElement>(root: ParentNode, selector: string): Found => root.querySelector<Found>(selector)!
const text = (root: ParentNode, selector: string): string => (root.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim()
async function type(input: HTMLInputElement, value: string): Promise<void> {
  input.value = value
  input.dispatchEvent(new InputEvent('input', { bubbles: true }))
  await nextTick()
}
const asks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

test('the parts may become panes however they are chosen: with the list beside them they kept their frames', async () => {
  const { root, props } = await open({ sections: 'list' })
  expect(root.querySelector('.settings-page__body')!.hasAttribute('data-panes')).toBe(true)
  props['sections'] = 'tabs'
  await nextTick()
  expect(root.querySelector('.settings-page__body')!.hasAttribute('data-panes')).toBe(true)
})

test('the email a customer reads follows the form, marks what the field changes, and speaks its own language', async () => {
  const { root } = await open()
  const name = at<HTMLInputElement>(root, 'input[name="companyName"]')
  name.focus()
  await type(name, 'Northwind Beans')
  expect([...root.querySelectorAll('.mail [data-about]')].map((mark) => mark.textContent)).toEqual(['Northwind Beans', 'Northwind Beans'])
  // Whoever goes down to look at it still finds the mark; the next field takes it.
  name.blur()
  await nextTick()
  expect(root.querySelectorAll('.mail [data-about]')).toHaveLength(2)
  at<HTMLInputElement>(root, 'input[name="supportEmail"]').focus()
  await nextTick()
  expect([...root.querySelectorAll('.mail [data-about]')].map((mark) => mark.textContent)).toEqual([at<HTMLInputElement>(root, 'input[name="supportEmail"]').value])

  const language = at<HTMLSelectElement>(root, 'select[name="language"]')
  language.value = 'de'
  language.dispatchEvent(new Event('change', { bubbles: true }))
  await nextTick()
  expect(text(root, '.mail')).toContain('Viele Grüße')
  expect(text(root, '.mail')).toMatch(/\d €/)
  expect(text(root, 'h1')).toBe('Settings')
})

test('edits outlive a look at another part, whose tab says so, and leaving asks', async () => {
  const { root, props } = await open()
  expect(asks()).toBe(false)
  await type(at(root, 'input[name="supportEmail"]'), 'hello@ostermoor.example')
  props['tab'] = 'mails'
  await nextTick()
  expect(text(root, '.ui-page-header nav a')).toBe('Company Unsaved changes')
  expect(asks()).toBe(true)
  props['tab'] = 'company'
  await nextTick()
  expect(at<HTMLInputElement>(root, 'input[name="supportEmail"]').value).toBe('hello@ostermoor.example')
})

test('a switch is saved by its press and leaves nothing unsaved', async () => {
  const { root } = await open({ tab: 'mails' })
  const toggle = at(root, '[role="switch"]')
  const before = toggle.getAttribute('aria-checked')
  toggle.click()
  await nextTick()
  expect(asks()).toBe(false)
  await settle()
  expect(toggle.getAttribute('aria-checked')).not.toBe(before)
})

test('the choices of appearance are worn at once', async () => {
  const chosen: string[] = []
  const { root } = await open({ tab: 'appearance', look: 'a', looks: [{ value: 'a', label: 'Plain' }, { value: 'b', label: 'Warm' }], 'onUpdate:look': (look: string) => chosen.push(look) })
  const { theme, density, motion } = useTheme()
  const before = [theme.value, density.value, motion.value] as const
  const page = document.documentElement
  for (const [name, value] of [['look', 'b'], ['theme', 'dark'], ['density', 'compact'], ['motion', 'reduced'], ['locale', 'de']]) at(root, `[name="${name}"][value="${value}"]`).click()
  await nextTick()
  expect(chosen).toEqual(['b'])
  expect([page.dataset['theme'], page.dataset['density'], page.dataset['motion']]).toEqual(['dark', 'compact', 'reduced'])
  expect(text(root, 'h1')).toBe('Einstellungen')
  ;[theme.value, density.value, motion.value] = before
  await nextTick()
})

test('the language of the page is marked, also where the page knows the country', async () => {
  const { root } = await open({ tab: 'appearance' })
  const marked = (): string[] => [...root.querySelectorAll<HTMLInputElement>('[name="locale"]:checked')].map(({ value }) => value)
  expect(marked()).toEqual(['en'])
  locale!.value = 'en-GB'
  await nextTick()
  expect(marked()).toEqual(['en'])
  locale!.value = 'de-AT'
  await nextTick()
  expect(marked()).toEqual(['de'])
})

test('one look is no choice', async () => {
  const { root } = await open({ tab: 'appearance', look: 'a', looks: [{ value: 'a', label: 'Plain' }] })
  expect(root.querySelector('[name="look"]')).toBeNull()
})

test('deleting names what goes, wants the name typed, and drops what was not saved', async () => {
  let gone = 0
  const { root } = await open({ onDeleted: () => { gone += 1 } })
  await type(at(root, 'input[name="companyName"]'), 'Something else')
  expect(text(root, '.company__delete')).toMatch(/This deletes \d+ customers and \d+ orders for good, and all \d+ people can no longer sign in/)
  at(root, '.company__delete [data-action="deleteWorkspace"]').click()
  await settle()
  const dialog = at(document, 'dialog[open]')
  // The name the workspace has, not the one being typed.
  expect(text(dialog, 'h2')).toBe(`Delete the workspace of ${company.name}?`)
  const field = at<HTMLInputElement>(dialog, 'input')
  await type(field, 'Something else')
  at(dialog, '[data-action="deleteWorkspace"]').click()
  await settle()
  expect(gone).toBe(0)
  expect(field.getAttribute('aria-invalid')).toBe('true')
  await type(field, company.name)
  at(dialog, '[data-action="deleteWorkspace"]').click()
  await settle()
  expect(gone).toBe(1)
  expect(asks()).toBe(false)
})

test('while the workspace is being deleted Back waits: the application leaves it by itself', async () => {
  let gone = 0
  const { root } = await open({ onDeleted: () => { gone += 1 } })
  const { router, engine } = view!
  await router.push('/?tab=profile')
  await router.push('/')
  at(root, '.company__delete [data-action="deleteWorkspace"]').click()
  await settle()
  const dialog = at(document, 'dialog[open]')
  await type(at<HTMLInputElement>(dialog, 'input'), company.name)
  engine.show('slow')
  at(dialog, '[data-action="deleteWorkspace"]').click()
  await settle(2)
  router.back()
  await settle(4)
  expect([router.currentRoute.value.fullPath, gone]).toEqual(['/', 0])
  engine.show('normal')
  await until(() => gone === 1)
  await router.push('/?tab=profile')
  expect(router.currentRoute.value.fullPath).toBe('/?tab=profile')
})

test('a page that knows the country writes the day in the email as everywhere on it', async () => {
  const { root } = await open()
  expect(text(root, '.mail')).toMatch(/came in on [A-Z][a-z]+ \d+, \d{4}/)
  locale!.value = 'en-GB'
  await nextTick()
  expect(text(root, '.mail')).toMatch(/came in on \d+ [A-Z][a-z]+ \d{4}/)
  expect(text(root, '.mail')).toContain('We have your order')
})

test('on the first day there is a preview, too, and the way out speaks of what is there', async () => {
  const { root } = await open({}, ({ store }) => {
    for (const table of ['orders', 'customers'] as const) for (const { id } of [...store.tables[table]]) store.remove(table, id)
  })
  expect(text(root, '.mail')).toContain('We have your order')
  expect(text(root, '.mail')).toContain('Café Morgenrot')
  expect(text(root, '.mail figcaption')).toEndWith('with an order made up for you')
  expect(text(root, '.company__delete')).toMatch(/There is nothing in it yet, but all \d+ people can no longer sign in/)
  expect(text(root, '.company__delete')).not.toContain('Download')
})

test('whoever may not delete the workspace reads who can, and is asked nothing', async () => {
  const { root } = await open({}, ({ store }) => { store.update('users', store.tables.users[0]!.id, { role: 'member' }) })
  expect(text(root, '.company__delete')).toMatch(/^Delete the workspace\s*Only Jonas Behrendt can do that\.$/)
  expect(root.querySelector('.company__delete button')).toBeNull()
})

test('a name that is taken out leaves no mark in the email', async () => {
  const { root } = await open()
  const name = at<HTMLInputElement>(root, 'input[name="companyName"]')
  name.focus()
  await type(name, '')
  expect([...root.querySelectorAll('.mail [data-about]')].map((mark) => mark.childNodes.length > 0 && mark.textContent !== '')).toEqual([false, false])
})

test('no part is called what its tab is called: its title says for whom it counts', async () => {
  const { root, props } = await open()
  const titles: string[] = []
  for (const tab of ['company', 'profile', 'appearance', 'mails', 'keys']) {
    props['tab'] = tab
    await settle()
    titles.push(text(root, '.settings-page__body h2'))
  }
  expect(titles).toEqual(['For everybody who works here', 'How the others see you', 'Only on this device', 'What you get by email', 'For scripts and agents that work as you'])
})

test('the example is a real order, or one that is made up and says so; what did not come is not replaced by it', async () => {
  const first = await open()
  expect(text(first.root, '.mail figcaption')).toBe('What a customer reads')
  // Nobody is told that a draft has come in.
  const { orders } = view!.engine.store.tables
  const newest = (left: typeof orders) => [...left].sort((one, other) => (one.createdAt < other.createdAt ? 1 : -1))[0]!
  view!.engine.store.update('orders', newest(orders).id, { status: 'draft' })
  await settle(8)
  expect(text(first.root, '.mail')).toContain(newest(orders.filter(({ status }) => status !== 'draft' && status !== 'cancelled')).number)
  view!.unmount()
  const none = await open({}, (engine) => { for (const { id } of [...engine.store.tables.orders]) engine.store.remove('orders', id) })
  expect(text(none.root, '.mail figcaption')).toBe('What a customer will read, with an order made up for you')
  view!.unmount()
  const failed = await open({}, (engine) => { Object.defineProperty(engine.store.tables, 'orders', { get: () => { throw new Error('down') } }) })
  expect([failed.root.querySelector('.mail'), text(failed.root, '.company__failed')]).toEqual([null, expect.stringContaining('which did not come')])
})

test('while no time zone is chosen neither the hint nor the email tells a time', async () => {
  const { root } = await open()
  const zone = at<HTMLInputElement>(root, 'input[name="timezone"]')
  expect(text(root, '.company__form')).toContain('there now')
  expect(text(root, '.mail')).toMatch(/\d:\d\d/)
  zone.focus()
  await type(zone, '')
  zone.blur()
  await settle(4)
  expect([text(root, '.company__form').includes('there now'), /\d:\d\d/.test(text(root, '.mail'))]).toEqual([false, false])
})

test('a picture that is still on its way does not undo what was decided after it', async () => {
  const { root, props } = await open({ tab: 'profile' })
  const engine = view!.engine
  const me = () => engine.store.tables.users.find(({ id }) => id === 'usr-1')!
  engine.store.update('users', 'usr-1', { avatar: '/faces/ada.webp' })
  await settle()
  const pair = view!.pair.value
  const upload = pair.client.upload.bind(pair.client)
  let arrive = (): void => undefined
  pair.client.upload = (async (...given: Parameters<typeof upload>) => { await new Promise<void>((resolve) => { arrive = resolve }); return upload(...given) }) as typeof upload
  const input = at<HTMLInputElement>(root, 'input[name="avatar"]')
  Object.defineProperty(input, 'files', { value: [new File(['x'], 'new.png', { type: 'image/png' })] })
  input.dispatchEvent(new Event('change', { bubbles: true }))
  await settle(2)
  // A look at another part, and back: the old picture is taken away.
  props['tab'] = 'mails'
  await settle(2)
  props['tab'] = 'profile'
  await settle(2)
  ;[...root.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Remove')!.click()
  await settle(6)
  expect(me().avatar).toBeNull()
  arrive()
  await settle(8)
  expect(me().avatar).toBeNull()
})

test('of two pictures dropped one after the other the last one counts, and one that is refused behind another part says so', async () => {
  const { root, props } = await open({ tab: 'profile' })
  const engine = view!.engine
  const me = () => engine.store.tables.users.find(({ id }) => id === 'usr-1')!
  const pair = view!.pair.value
  const upload = pair.client.upload.bind(pair.client)
  const sent: string[] = []
  let answer = (_refused?: boolean): void => undefined
  pair.client.upload = (async (...given: Parameters<typeof upload>) => {
    sent.push((given[2] as File).name)
    if (await new Promise<boolean | undefined>((resolve) => { answer = resolve })) throw new Error('down')
    return { url: `/files/${(given[2] as File).name}` }
  }) as unknown as typeof upload
  const drop = (name: string) => at(root, '.picture').dispatchEvent(Object.assign(new Event('drop', { bubbles: true, cancelable: true }), { dataTransfer: { files: [new File(['x'], name, { type: 'image/png' })] } }))
  drop('first.png')
  await settle(2)
  drop('second.png')
  answer()
  await until(() => sent.length === 2)
  expect(me().avatar).not.toBe('/files/first.png')
  answer()
  await until(() => me().avatar === '/files/second.png')
  // One that is no picture leaves the one on its way alone, and says so.
  drop('fine.png')
  await until(() => sent.length === 3)
  at(root, '.picture').dispatchEvent(Object.assign(new Event('drop', { bubbles: true, cancelable: true }), { dataTransfer: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } }))
  await settle(2)
  expect(text(root, '.picture [role="alert"]')).toContain('JPG')
  answer()
  await until(() => me().avatar === '/files/fine.png')
  // The one that waits its turn goes out also when this part is left before.
  drop('first.png')
  await until(() => sent.length === 4)
  drop('second.png')
  await settle(2)
  props['tab'] = 'mails'
  await settle(2)
  answer()
  await until(() => sent.length === 5)
  answer()
  await until(() => me().avatar === '/files/second.png')
  props['tab'] = 'profile'
  await settle(6)
  drop('third.png')
  await until(() => sent.length === 6)
  props['tab'] = 'mails'
  await settle(2)
  answer(true)
  await until(() => toasts.length > 0)
  expect([toasts.at(-1)!.message, me().avatar]).toEqual(['Your new picture was not saved.', '/files/second.png'])
  toasts.splice(0)
})

test('a switch that is refused after somebody has gone on says so where they are', async () => {
  const { root, props } = await open({ tab: 'mails' })
  const toggle = at(root, '[role="switch"]')
  view!.engine.show('refuse')
  toggle.click()
  props['tab'] = 'profile'
  await settle(8)
  expect(toasts.map(({ message }) => message).join()).toContain('was not saved.')
  toasts.splice(0)
})
