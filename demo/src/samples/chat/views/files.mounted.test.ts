// Files: the marked one beside the list, an old version that says so, and that sharing, uploading and
// removing change the conversations and can be taken back.
import { describe, expect, test } from 'bun:test'
import type { Ref } from 'vue'
import { settle } from '../../../../../scripts/test/mount'
import type { Showing } from '../../sample'
import { openSample } from '../../testing'
import { sendMessage } from '../commands/write'
import { filesOf, postedIn } from '../derive/files'
import { state } from '../state'
import { heldAnswers } from './hands'

const open = (query = '', options: Parameters<typeof openSample>[2] = {}) => openSample('chat', `/files${query}`, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const button = (root: ParentNode, name: string): HTMLButtonElement => [...root.querySelectorAll('button')].find((each) => said(each) === name || each.getAttribute('aria-label') === name)!
const dialog = (): HTMLElement => document.querySelector<HTMLElement>('dialog[open]')!
const rows = (root: ParentNode): string[] => [...root.querySelectorAll('tr.ui-table__row')].map(said)
async function press(element: HTMLElement): Promise<void> {
  element.click()
  await settle(12)
}

describe('files', () => {
  test('the newest is marked and beside the list, with where it was posted', async () => {
    const { root } = await open()
    expect(rows(root)).toHaveLength(13)
    expect(said(root.querySelector('tr[aria-current="true"]'))).toContain('gallery-2-morning.webp')
    expect(said(root.querySelector('.file'))).toContain('Posted in')
    expect(root.querySelector('.file a[href*="/d/seun"]')).toBeTruthy()
  })

  test('an address with an old plan opens it inside the one that counts and says what replaced it', async () => {
    const { root } = await open('?file=f2')
    expect(rows(root)).toHaveLength(14)
    expect(said(root.querySelector('.file'))).toContain('Replaced by rev D')
    await press(button(root.querySelector('.file')!, 'Show rev D'))
    expect(said(root.querySelector('tr[aria-current="true"]'))).toContain('rev-D')
  })

  test('counts what stands there: a replaced plan is inside the one that counts', async () => {
    const { root } = await open()
    expect([...root.querySelectorAll('[role=tab]')].map(said)).toEqual(['All 13', 'Images 4', 'Drawings 2', 'Documents 7'])
  })

  test('large, an old plan stands in the place of the valid one, and the row follows from one to the next', async () => {
    const { root } = await open('?file=f2')
    await press(root.querySelector<HTMLElement>('.file .look')!)
    const title = (): string => said(document.querySelector('.ui-lightbox__title'))
    const place = title()
    expect(place).toContain('rev-C')
    expect(place).toEndWith('of 13')
    // The details beside it say that it was replaced; over the page it is said once.
    await press([...document.querySelectorAll<HTMLElement>('.ui-lightbox button')].find((each) => said(each) === 'Show rev D')!)
    expect(title()).toBe(place.replaceAll('rev-C', 'rev-D'))
    document.querySelector('.ui-lightbox__stage')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }))
    await settle(12)
    expect(title()).not.toContain('floor-plan')
    expect(title()).toContain(said(root.querySelector('tr[aria-current="true"] .words')))
  })

  test('where it was not taken it is not said to be posted', async () => {
    const { root, context } = await open('?file=f1')
    ;(context.show as Ref<Showing>).value = 'refuse'
    const { sending } = sendMessage({ files: ['f1'], place: { conversation: 'wiebke' }, text: '' })
    await sending
    await settle(12)
    expect([...root.querySelectorAll('.file time[data-state]')].map(said)).toEqual(['Not sent'])
  })

  test('sharing asks for a place, posts there, and Undo takes it back', async () => {
    const { root } = await open('?file=f1')
    await press(button(root.querySelector('.file')!, 'Share'))
    const field = dialog().querySelector<HTMLInputElement>('input[role=combobox]')!
    field.focus()
    field.value = 'wieb'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(12)
    const option = [...document.querySelectorAll<HTMLElement>('[role=option]')].find((each) => said(each).includes('Wiebke'))!
    option.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await press(option)
    const before = postedIn(state, 'f1').length
    await press(dialog().querySelector<HTMLElement>('[data-action=shareFile]')!)
    expect(postedIn(state, 'f1')).toHaveLength(before + 1)
    expect(postedIn(state, 'f1').some((message) => message.in === 'wiebke')).toBe(true)
    await press(button(document, 'Undo'))
    expect(postedIn(state, 'f1')).toHaveLength(before)
  })

  test('sent with nothing in it, each of the forms says at its fields what is missing until it is chosen, and nothing of it when it opens again', async () => {
    const { root } = await open('?file=f1')
    const asks = (): (string | undefined)[] => [...dialog().querySelectorAll('.ui-field')].filter((field) => field.querySelector('.ui-field__error')).map((field) => `${said(field.querySelector('.ui-field__label > span'))}: ${said(field.querySelector('.ui-field__error'))}`)
    const forms: [HTMLElement, string, string[]][] = [
      [button(root, 'Upload'), 'shareFile', ['Files: Choose at least one file.', 'Post in: Fill this in.']],
      [button(root.querySelector('.file')!, 'Share'), 'shareFile', ['To: Fill this in.']],
      [root.querySelector<HTMLElement>('button[data-action=openDirect]')!, 'openDirect', ['To: Fill this in.']],
    ]
    for (const [opener, action, missing] of forms) {
      await press(opener)
      await press(dialog().querySelector<HTMLElement>(`[data-action=${action}]`)!)
      expect(asks()).toEqual(missing)
      await press(dialog().querySelector<HTMLElement>('input[role=combobox]')!)
      await press(dialog().querySelector<HTMLElement>('[role=option]')!)
      expect(asks()).toEqual(missing.filter((each) => each.startsWith('Files')))
      await press(button(dialog(), 'Cancel'))
      await press(opener)
      expect(asks()).toEqual([])
      await press(button(dialog(), 'Cancel'))
    }
  })

  test('the list says which version is valid and where a file was posted', async () => {
    const { root } = await open('?file=f2')
    const row = (name: string): string => rows(root).find((each) => each.includes(name))!
    expect(row('rev-D')).toContain('valid')
    expect(row('rev-C')).toContain('replaced by rev D')
    // Where there is one version only, nothing is said.
    expect(row('label-proof')).not.toMatch(/valid|replaced/)
    expect([...root.querySelector('main thead tr')!.children].map(said).filter((head) => head !== 'Details')).toEqual(['Name', 'From', 'Posted in', 'Sent'])
  })

  test('only your own file can be removed: its neighbour is marked, and Undo brings it back', async () => {
    const { root } = await open('?file=f11')
    await press(root.querySelector<HTMLElement>('.acts [aria-haspopup]')!)
    await press([...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find((each) => said(each) === 'Remove')!)
    expect(filesOf(state).some(({ id }) => id === 'f11')).toBe(false)
    expect(said(root.querySelector('tr[aria-current="true"]'))).toContain('label-proof_01-06.pdf')
    await press(button(document, 'Undo'))
    expect(filesOf(state).some(({ id }) => id === 'f11')).toBe(true)
  })

  test('what is stopped while it is taken in is not posted with the others', async () => {
    const { root } = await open()
    const before = Object.keys(state.files).length
    await press(button(root, 'Upload'))
    const taken = heldAnswers()
    const input = dialog().querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'ramp.txt', { type: 'text/plain' })] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await settle(4)
    await press(button(dialog(), 'Cancel ramp.txt'))
    await taken()
    expect(Object.keys(state.files)).toHaveLength(before)
    expect(said(dialog().querySelector('[data-action=shareFile]'))).toBe('Post')
  })

  test('S shares the picture that has the focus, and nothing without one', async () => {
    const { root } = await open('?kind=image')
    const pressS = async (on: Element): Promise<void> => { on.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', bubbles: true, cancelable: true })); await settle(12) }
    await pressS(document.body)
    expect(dialog()).toBeNull()
    const tile = [...root.querySelectorAll<HTMLElement>('.tiles [data-lightbox]')].at(-1)!
    ;(tile.matches('button') ? tile : tile.querySelector<HTMLElement>('button')!).focus()
    await pressS(document.activeElement!)
    expect(said(dialog())).toContain(state.files[tile.dataset['lightbox']!]!.name)
  })

  test('an old plan goes out only when one says so, and large it can be shared without the details', async () => {
    const { root } = await open('?file=f2')
    await press(root.querySelector<HTMLElement>('.file .look')!)
    const large = (): HTMLElement => document.querySelector<HTMLElement>('.ui-lightbox')!
    const acts = (): number => large().querySelectorAll('[data-action=shareFile]').length
    expect(acts()).toBe(1)
    await press(large().querySelector<HTMLElement>('button[aria-pressed]')!)
    expect(acts()).toBe(1)
    await press(large().querySelector<HTMLElement>('[data-action=shareFile]')!)
    const asks = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1)!
    expect(said(asks().querySelector('[data-action=shareFile]'))).toBe('Share rev C anyway')
    await press(button(asks(), 'Use rev D'))
    expect(said(asks().querySelector('[data-action=shareFile]'))).toBe('Share')
  })

  test('how the table is sorted stays when one looks at another kind', async () => {
    const { root } = await open()
    const heads = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('th[aria-sort] button, th button')]
    await press(heads().find((each) => said(each).startsWith('Name'))!)
    const first = rows(root)[0]
    const tab = (name: string): HTMLElement => [...root.querySelectorAll<HTMLElement>('[role=tab]')].find((each) => said(each).startsWith(name))!
    await press(tab('Images'))
    await press(tab('All'))
    expect(rows(root)[0]).toBe(first!)
  })

  test('while the files are not there no key shares one', async () => {
    await open('', { show: 'loading' })
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', bubbles: true, cancelable: true }))
    await settle(12)
    expect(dialog()).toBeNull()
  })

  test('nothing found says so and shows all again with one press', async () => {
    const { root } = await open('?q=zeppelin')
    expect(said(root.querySelector('main'))).toContain('Nothing matches')
    await press(button(root, 'Show all files'))
    expect(rows(root)).toHaveLength(13)
  })

  test('before the first file there is one Button, to upload one', async () => {
    const { root } = await open('', { show: 'empty' })
    expect(said(root.querySelector('main'))).toContain('No files yet')
    expect([...root.querySelectorAll('main button')].filter((each) => each.closest('dialog') === null).map(said)).toEqual(['Upload'])
  })
})
