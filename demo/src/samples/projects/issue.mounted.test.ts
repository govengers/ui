// The page of an issue: every value is changed where it stands, a refusal says why, and what is
// written, linked or deleted can be taken back.
import { describe, expect, test } from 'bun:test'
import { settle } from '../../../../scripts/test/mount'
import { openSample, type OpenSample } from '../testing'
import type { Issue, Shown, Tables } from './model'

type Open = OpenSample<Tables, Shown>
const open = (path: string, options: Parameters<typeof openSample>[2] = {}): Promise<Open> => openSample<Tables, Shown>('projects', path, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const button = (label: string, root: ParentNode = document): HTMLElement => [...root.querySelectorAll<HTMLElement>('button, a, [role="menuitem"]')].filter((each) => !each.closest('[data-away], [aria-hidden="true"]')).find((each) => said(each) === label || each.getAttribute('aria-label') === label)!
const stored = ({ engine }: Open, id: string) => engine.store.tables.issues.find((issue) => issue.id === id)!

async function press(element: HTMLElement | null | undefined): Promise<void> {
  expect(element).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle(10)
}
async function choose(root: ParentNode, name: keyof Issue, value: string, event = 'change'): Promise<void> {
  const field = root.querySelector<HTMLInputElement>(`[name="${name}"]`)!
  field.value = value
  field.dispatchEvent(new Event(event, { bubbles: true }))
  await settle(10)
}
const valueOf = (root: ParentNode, name: string): string => root.querySelector<HTMLSelectElement>(`[name="${name}"]`)!.value

describe('the page of an issue', () => {
  test('says what it is, what was said, what it waits for and that it takes long', async () => {
    const { root } = await open('/issues/FW-214')
    expect(said(root.querySelector('main h1'))).toBe('Radio drops off the mesh after a brown-out')
    expect([valueOf(root, 'status'), valueOf(root, 'assignee'), valueOf(root, 'estimate'), valueOf(root, 'due')]).toEqual(['doing', 'tomasz', '3', '02/11/2027'])
    expect([...root.querySelectorAll('.links li p')].map(said)).toEqual(['HW-88 Rework the antenna match on board rev CMatteo, due today', 'FW-221 Freeze the radio parameter tableTomasz, due Friday'])
    expect(said(root.querySelector('.late'))).toBe('In progress for 10 days. 85 of 100 issues are done within 5 days.')
    expect(said(root.querySelector('.history'))).toContain('Reproduced on 3 of 5 boards')
  })

  test('changes a value where it stands, and takes it back', async () => {
    const app = await open('/issues/FW-217')
    await choose(app.root, 'assignee', 'jonas')
    expect(stored(app, 'FW-217').assignee).toBe('jonas')
    app.root.querySelector<HTMLInputElement>('[name="estimate"]')!.focus()
    await choose(app.root, 'estimate', '2.5', 'input')
    app.root.querySelector<HTMLInputElement>('[name="estimate"]')!.blur()
    await settle(10)
    expect(stored(app, 'FW-217').estimate).toBe(2.5)
    // The toast before it is on its way out.
    await press([...document.querySelectorAll('button')].filter((each) => said(each) === 'Undo').at(-1))
    expect([stored(app, 'FW-217').estimate, valueOf(app.root, 'estimate')]).toEqual([1, '1'])
  })

  test('puts the old value back when the server refuses, and says why', async () => {
    const app = await open('/issues/FW-214')
    await choose(app.root, 'status', 'done')
    expect(stored(app, 'FW-214').status).toBe('doing')
    expect(valueOf(app.root, 'status')).toBe('doing')
    expect(said(document.body)).toContain('FW-214 waits for HW-88. Finish that first or remove the link.')
  })

  test('sends only the field that was edited', async () => {
    const app = await open('/issues/FW-217')
    await press(button('Edit', app.root))
    // A colleague changes the title meanwhile.
    app.engine.context.update('issues', 'FW-217', { title: 'Frost protection without a schedule' })
    await settle(10)
    expect(app.root.querySelector<HTMLInputElement>('.edit [name="title"]')!.value).toBe('Frost protection without a schedule')
    await choose(app.root, 'text', 'Shorter.', 'input')
    app.root.querySelector<HTMLFormElement>('form.edit')!.requestSubmit()
    await settle(10)
    expect(stored(app, 'FW-217')).toMatchObject({ title: 'Frost protection without a schedule', text: 'Shorter.' })
    expect(app.root.querySelector('form.edit')).toBeNull()
  })

  test('approves for the reviewer, and asks for the word when something is missing', async () => {
    const app = await open('/issues/FW-209')
    await press(button('Ask for changes', app.root))
    expect(said(app.root.querySelector('.comment'))).toContain('Say what is missing, Leyla gets it with the issue.')
    expect(document.activeElement).toBe(app.root.querySelector('.comment textarea'))
    await press(button('Approve', app.root))
    expect(stored(app, 'FW-209').status).toBe('done')
    expect(valueOf(app.root, 'status')).toBe('done')
    expect(button('Reopen', app.root)).toBeTruthy()
  })

  test('a comment answers the question and takes it off Today', async () => {
    const app = await open('/issues/FW-214')
    const field = app.root.querySelector<HTMLTextAreaElement>('.comment textarea')!
    expect(field.placeholder).toBe('Answer Tomasz')
    field.value = 'Yes, for the pilot.'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle()
    await press(button('Send', app.root))
    expect(said([...app.root.querySelectorAll('.history [data-entry]')].at(-1))).toContain('Yes, for the pilot.')
    expect([field.value, field.placeholder]).toEqual(['', 'Write a comment'])
    expect(said(app.root.querySelector('.ui-app-shell__nav .ui-nav-entry__count'))).toBe('3')
  })

  test('links another issue, but not in a circle', async () => {
    const app = await open('/issues/FW-214')
    const link = async (words: string): Promise<void> => {
      await press(button('Add an issue it waits for', app.root))
      const field = app.root.querySelector<HTMLInputElement>('[name="blockedBy"]')!
      expect(document.activeElement).toBe(field)
      field.value = words
      field.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 200)) // the search waits for the last letter
      await settle(10)
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await settle(10)
    }
    await link('Freeze the radio')
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88'])
    expect(said(document.body)).toContain('FW-221 already waits for FW-214.')
    await link('Frost protection')
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88', 'FW-217'])
    await press(button('It no longer waits for FW-217', app.root))
    expect(stored(app, 'FW-214').blockedBy).toEqual(['HW-88'])
  })

  test('sees that a colleague finished what it waits for', async () => {
    const app = await open('/issues/FW-214')
    app.context.clock.set(app.context.clock.now() + 20_000)
    await settle(10)
    expect(stored(app, 'HW-88').status).toBe('done')
    expect(said(app.root.querySelector('.links'))).toContain('Nothing. It can go on.')
    // It is the colleague's step: Undo is for one's own.
    expect(button('Undo')).toBeUndefined()
  })

  test('deletes after a question, goes back and can be undone', async () => {
    const app = await open('/issues/FW-217')
    const before = structuredClone(app.engine.store.tables.issues)
    await press(button('Actions', app.root))
    await press(button('Delete issue'))
    await press([...document.querySelectorAll<HTMLElement>('dialog[open] button')].find((each) => said(each) === 'Delete issue'))
    expect(stored(app, 'FW-217')).toBeUndefined()
    expect(app.router.currentRoute.value.path).toBe('/')
    await press(button('Undo'))
    expect(app.engine.store.tables.issues).toEqual(before)
  })

  test('an id that is none says so', async () => {
    const { root } = await open('/issues/FW-999')
    expect(said(root.querySelector('main'))).toContain('FW-999 does not exist')
  })
})
