// SettingsPage mounted (D69): what is typed is seen in the email before it is saved, edits outlive a look
// at another part, a choice of appearance is worn at once, and only the right name deletes the workspace.
import { afterEach, expect, test } from 'bun:test'
import { nextTick, reactive, type Component } from 'vue'
import { company } from '../../demo/src/fake/people'
import { mount, settle, type Mounted } from '../../scripts/test/mount'
import { useTheme } from '../../ui/theme'
import SettingsPage from './SettingsPage.vue'

let view: Mounted | undefined
afterEach(() => {
  view?.unmount()
  view = undefined
})

async function open(props: Record<string, unknown> = {}): Promise<{ root: HTMLElement; props: Record<string, unknown> }> {
  const own = reactive<Record<string, unknown>>({ tab: 'company', ...props })
  view = mount(SettingsPage as Component, () => ({ ...own }))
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

test('the email a customer reads follows the form, marks what the field changes, and speaks its own language', async () => {
  const { root } = await open()
  const name = at<HTMLInputElement>(root, 'input[name="companyName"]')
  name.focus()
  await type(name, 'Northwind Beans')
  expect([...root.querySelectorAll('.mail [data-about]')].map((mark) => mark.textContent)).toEqual(['Northwind Beans', 'Northwind Beans'])
  name.blur()
  await nextTick()
  expect(root.querySelector('.mail [data-about]')).toBeNull()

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

test('one look is no choice', async () => {
  const { root } = await open({ tab: 'appearance', look: 'a', looks: [{ value: 'a', label: 'Plain' }] })
  expect(root.querySelector('[name="look"]')).toBeNull()
})

test('deleting names what goes, wants the name typed, and drops what was not saved', async () => {
  let gone = 0
  const { root } = await open({ onDeleted: () => { gone += 1 } })
  await type(at(root, 'input[name="companyName"]'), 'Something else')
  expect(text(root, '.company__delete')).toMatch(/\d+ customers and \d+ orders are deleted for good, and all \d+ people/)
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
