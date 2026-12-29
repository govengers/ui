// The search: the sentence with the words and what was said around it, filters that can be typed, and the
// filter that costs the most when nothing is left.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { settle } from '../../../../../scripts/test/mount'
import type { Ref } from 'vue'
import type { Showing } from '../../sample'
import { openSample } from '../../testing'
import { latency } from '../server'
import { state } from '../state'

const { normal } = latency
beforeAll(() => { latency.normal = 0 })
afterAll(() => { latency.normal = normal })

const open = (query = '', options: Parameters<typeof openSample>[2] = {}) => openSample('chat', `/search${query}`, options)
const said = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim()
const rows = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('main [data-row]')].filter((row) => row.querySelector('.ui-item__press') !== null)
const field = (root: ParentNode): HTMLInputElement => root.querySelector('input[name=search]')!
/** The answer comes 150 ms after the last letter. */
const answer = async (): Promise<void> => { await new Promise((resolve) => setTimeout(resolve, 200)); await settle(24) }
async function type(root: ParentNode, text: string): Promise<void> {
  field(root).value = text
  field(root).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(4)
}
const key = (element: Element, name: string): boolean => element.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }))

describe('the search', () => {
  test('finds four sentences with "glass", and what was said around the first stands beside them', async () => {
    const { root } = await open('?q=glass')
    expect(rows(root).map((row) => said(row.querySelector('.said')))).toEqual(['Order the pane for showcase 7, express: Brenholm Glass', 'Brenholm Glass opens at 08:00.', 'Please leave the glass offcuts behind bench 1 alone.', '25 mm in front of the glass, see detail 3.'])
    expect([...root.querySelectorAll('[role=tab]')].map(said)).toEqual(['Messages 4', 'Files 0', 'People 0', 'Channels 1'])
    expect(said(root.querySelector('.excerpt h2'))).toBe('Showcase 7: side panel cracked in transit')
    expect(root.querySelectorAll('.excerpt [data-message]')).toHaveLength(3)
    expect(root.querySelector('.excerpt textarea')).toBeNull()
    // A request is answered where it was asked; here it says only whom it waits for.
    expect([...root.querySelectorAll('.excerpt [data-answer], .excerpt [data-action="toggleReaction"]')]).toEqual([])
    expect(said(root.querySelector('.excerpt .ui-decision-card__foot'))).toBe('Waiting for you')
  })

  test('shows what was there until the new answer comes', async () => {
    const { root } = await open('?q=glass')
    await type(root, 'glass offcuts')
    expect(rows(root)).toHaveLength(4)
    await answer()
    expect(rows(root)).toHaveLength(1)
  })

  test('a filter can be typed, and becomes a chip', async () => {
    const { root, router } = await open()
    await type(root, 'from:petra glass ')
    await answer()
    expect(router.currentRoute.value.query).toMatchObject({ from: 'petra' })
    expect(field(root).value.trim()).toBe('glass')
    expect(rows(root)).toHaveLength(2)
    // People and channels have no sender.
    expect(root.querySelectorAll('[role=tab]')).toHaveLength(2)
  })

  test('a German types von:, too, and the chip says it as a sentence', async () => {
    const { root, router } = await open('', { locale: 'de' })
    await type(root, 'von:petra glass ')
    await answer()
    expect(router.currentRoute.value.query).toMatchObject({ from: 'petra' })
    expect(said(root.querySelector('main .ui-filter-chip'))).toStartWith('Absender ist Petra Halloran')
  })

  test('that failed says so like every other list, and tries again', async () => {
    const { root } = await open('?q=glass', { show: 'error' })
    await answer()
    expect(said(root.querySelector('main .ui-empty-state'))).toStartWith('The search did not answer.')
    expect([...root.querySelectorAll('main button')].filter((each) => said(each) === 'Retry')).toHaveLength(1)
  })

  test('with filters keeps the row one was at, for the way back', async () => {
    const { root, router } = await open('?q=glass&from=petra')
    await answer()
    rows(root)[1]!.querySelector<HTMLElement>('.ui-item__press')!.click()
    await settle(12)
    const { fullPath, query } = router.currentRoute.value
    expect(query).toMatchObject({ from: 'petra', row: rows(root)[1]!.dataset['row']! })
    await router.push('/files')
    await router.push(fullPath)
    await answer()
    expect(router.currentRoute.value.fullPath).toBe(fullPath)
    expect(rows(root)[1]!.contains(document.activeElement)).toBe(true)
  })

  test('with nothing left it names the filter without which the most would be there', async () => {
    const { root } = await open('?q=ramp&from=petra&in=deliveries')
    const without = [...root.querySelectorAll('main button')].find((each) => said(each).startsWith('Show 3'))!
    expect(said(without)).toBe('Show 3 without “Sender is Petra Halloran”')
    ;(without as HTMLElement).click()
    await answer()
    expect(rows(root)).toHaveLength(3)
  })

  test('the keys lead from the field into the results, into the conversation, and back to the row', async () => {
    const { root, router } = await open('?q=glass')
    field(root).focus()
    key(field(root), 'ArrowDown')
    await settle()
    expect(document.activeElement?.closest('[data-row]')).toBe(rows(root)[0]!)
    key(document.activeElement!, 'Escape')
    expect(document.activeElement).toBe(field(root))
    rows(root)[1]!.querySelector<HTMLElement>('button')!.click()
    await settle(8)
    expect(router.currentRoute.value.path).toBe('/search')
    // The history of a test does not tell where one came from, that of a browser does.
    history.replaceState({ ...history.state, back: router.currentRoute.value.fullPath }, '')
    rows(root)[1]!.querySelector<HTMLElement>('button')!.click()
    await settle(12)
    expect(router.currentRoute.value.fullPath).toStartWith('/c/harbour-museum/t/m7?m=')
    expect(state.searches[0]).toBe('glass')
    // Escape leads back to the row it came from, and Down from the words to that row, not to the first one.
    key(document.body, 'Escape')
    await settle(24)
    history.replaceState({ ...history.state, back: undefined }, '')
    expect(router.currentRoute.value.path).toBe('/search')
    expect(document.activeElement?.closest('[data-row]')).toBe(rows(root)[1]!)
    field(root).focus()
    key(field(root), 'ArrowDown')
    await settle(8)
    expect(document.activeElement?.closest('[data-row]')).toBe(rows(root)[1]!)
  })

  test('Down before the answer is there waits for it, and leads to what was typed', async () => {
    const { root } = await open('?q=glass')
    field(root).focus()
    await type(root, 'glass offcuts')
    key(field(root), 'ArrowDown')
    await settle(4)
    expect(document.activeElement).toBe(field(root))
    await answer()
    expect(rows(root)).toHaveLength(1)
    expect(rows(root)[0]!.contains(document.activeElement)).toBe(true)
  })

  test('a question and its answer are found with the words of both, and the row shows both', async () => {
    const { root } = await open('?q=rail%20glass')
    expect(rows(root)).toHaveLength(1)
    expect(said(rows(root)[0]!.querySelector('.said'))).toBe('Kofi: “Where do the label rails sit in rev D?” 25 mm in front of the glass, see detail 3.')
  })

  test('one that was refused leaves the keys in the field, and asks again when the line is back', async () => {
    const { root, context } = await open('?q=glass')
    ;(context.show as Ref<Showing>).value = 'offline'
    field(root).focus()
    await type(root, 'glass offcuts')
    key(field(root), 'ArrowDown')
    await answer()
    expect(said(root.querySelector('main'))).toContain('The search goes on when it is back.')
    expect(document.activeElement).toBe(field(root))
    ;(context.show as Ref<Showing>).value = 'normal'
    await answer()
    expect(rows(root)).toHaveLength(1)
  })

  test('with has:file it looks for files, too; with a reaction only for messages', async () => {
    const { root, router } = await open('?q=plan&has=file')
    expect([...root.querySelectorAll('[role=tab]')].map(said)).toHaveLength(2)
    await router.push('/search?q=plan&has=reaction')
    await answer()
    expect(root.querySelectorAll('[role=tab]')).toHaveLength(0)
  })

  test('an archived channel says so and offers nobody to join it', async () => {
    const { root } = await open('?q=tender-archive&kind=channels')
    expect(said(rows(root)[0]!)).toContain('Archived')
    expect([...root.querySelectorAll('main button')].map(said)).not.toContain('Join')
  })

  test('where the words find nothing together each is offered by itself', async () => {
    const { root } = await open('?q=ramp%20glass%20offcuts')
    const offers = [...root.querySelectorAll<HTMLElement>('main .ui-empty-state button')]
    expect(offers.map(said)).toEqual(['Show 6 with “ramp”', 'Show 4 with “glass”', 'Show 2 with “offcuts”'])
    offers[1]!.click()
    await answer()
    expect(rows(root)).toHaveLength(4)
  })

  test('where another kind has something, that is offered', async () => {
    const { root } = await open('?q=glass&kind=files')
    expect(said(root.querySelector('main .ui-empty-state'))).toContain('No file matches “glass”')
    root.querySelector<HTMLElement>('main .ui-empty-state button')!.click()
    await answer()
    expect(rows(root)).toHaveLength(4)
  })

  test('a file that has nothing to do with what was found does not stand beside it', async () => {
    const { root } = await open('?q=was%20moved&kind=files&row=f7')
    expect(root.querySelector<HTMLElement>('.file')!.dataset['file']).toBe('f2')
  })

  test('the valid version of a replaced file is shown although the words do not find it', async () => {
    const { root } = await open('?q=was%20moved&kind=files')
    expect(rows(root)).toHaveLength(1)
    ;[...root.querySelectorAll<HTMLElement>('.file button')].find((each) => said(each) === 'Show rev D')!.click()
    await settle(12)
    expect(root.querySelector<HTMLElement>('.file')!.dataset['file']).toBe('f1')
  })

  test('before a letter is typed the last searches and your name are there', async () => {
    const { root } = await open()
    expect(rows(root).map((row) => said(row.querySelector('.ui-item__title')))).toEqual([...state.searches, 'Petra HalloranThread in #harbour-museum', 'Matteo BriskThread in #drawings'])
    rows(root)[1]!.querySelector<HTMLElement>('button')!.click()
    await answer()
    expect(field(root).value).toBe('label proof')
    expect(said(root.querySelector('[role=tab][aria-selected=true]'))).toBe('Messages 1')
  })
})
