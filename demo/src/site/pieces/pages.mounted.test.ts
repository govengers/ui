// The gallery and the stage as somebody uses them: typing, choosing, setting a prop.
import { join } from 'node:path'
import { beforeAll, describe, expect, mock, test } from 'bun:test'
import { nextTick, shallowRef, type Component } from 'vue'
import { collect } from '../../../../scripts/pieces/data'
import { groups as every } from '../../../../scripts/cards'
import { mount, type Mounted } from '../../../../scripts/test/mount'
import { mockAppearance } from '../appearance.mock'
import { roomOfSheet } from './stage-frame'

const all = collect(join(import.meta.dir, '..', '..', '..', '..'))
const [first] = all.entries
let Gallery: Component
let PlayGround: Component

beforeAll(async () => {
  // Nothing comes near a screen that is not there: the tiles stay without their pictures.
  Object.assign(globalThis, { IntersectionObserver: class { observe(): void {} unobserve(): void {} disconnect(): void {} } })
  mock.module('virtual:pieces', () => ({ pieces: all.entries, groups: every.filter(group => all.entries.some(entry => entry.group === group)) }))
  mock.module('virtual:previews', () => ({ previews: {}, pages: {} }))
  mockAppearance()
  Gallery = (await import('./GalleryPage.vue')).default
  PlayGround = (await import('./PlayGround.vue')).default
})

const names = ({ root }: Mounted): string[] => [...root.querySelectorAll('.tile .name')].map(link => link.textContent.trim())
async function type(view: Mounted, text: string): Promise<void> {
  const field = view.root.querySelector<HTMLInputElement>('input[name="find"]')!
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  await nextTick()
}

describe('the gallery', () => {
  test('shows every piece once, under the group it belongs to, with a link to its page', () => {
    const view = mount(Gallery)
    expect(names(view).sort()).toEqual(all.entries.map(({ name }) => name).sort())
    expect(view.root.querySelectorAll('h2')).toHaveLength(new Set(all.entries.map(({ group }) => group)).size)
    expect(view.root.querySelector(`a[href="/${first!.path}"]`)).not.toBeNull()
  })
  test('finds a piece by what it is for, and says by which word', async () => {
    const view = mount(Gallery)
    await type(view, 'side panel')
    expect(names(view)[0]).toBe('Sheet')
    // The word itself is what was typed: only another one says something.
    expect(view.root.querySelector('.tile')!.textContent).not.toContain('side panel')
    await type(view, 'side pan')
    expect(view.root.querySelector('.tile')!.textContent).toContain('side panel')
    // The groups are gone; what was found has a heading of its own, so nothing hangs under the title of the page.
    expect([...view.root.querySelectorAll('h2')].map(({ textContent }) => /pieces? for “side pan”/.test(textContent))).toEqual([true])
  })
  test('shows what to take instead of something that is not here', async () => {
    const view = mount(Gallery)
    await type(view, 'carousel')
    expect(view.root.querySelector('[role="status"]')!.textContent).toContain('No carousel here.')
    expect(names(view)).toContain('Pagination')
    await type(view, 'pricing table')
    expect(view.root.querySelector('[role="status"]')!.textContent).toContain('No pricing table here. The collection has no marketing pages.')
  })
  test('a piece of exactly that name is the answer: nothing says that it is not here', async () => {
    const view = mount(Gallery)
    for (const word of ['calendar', 'Table', 'focus', 'format']) {
      await type(view, word)
      expect([word, names(view)[0]!.toLowerCase()]).toEqual([word, word.toLowerCase()])
      expect(view.root.querySelector('[role="status"]')!.textContent).not.toContain('here.')
    }
  })
  test('a field comes before the module with nearly the same name', async () => {
    const view = mount(Gallery)
    await type(view, 'date')
    expect(names(view)[0]).toBe('DateField')
  })
  test('counts everything it found, and shows it', async () => {
    const view = mount(Gallery)
    await type(view, 'co')
    const count = Number(/^\d+/.exec(view.root.querySelector('[role="status"]')!.textContent.trim())![0])
    expect(count).toBeGreaterThan(24)
    expect(names(view)).toHaveLength(count)
  })
  test('a link to a group ends the search, no group stands between the field and what was found, and "Show all" leaves the person in the field', async () => {
    const view = mount(Gallery)
    await type(view, 'date')
    await new Promise(done => setTimeout(done, 20))
    expect(view.root.querySelector('.groups')).toBeNull()
    await view.router.push({ path: '/components', hash: '#lists' })
    await new Promise(done => setTimeout(done, 20))
    expect(view.root.querySelector<HTMLInputElement>('input[name="find"]')!.value).toBe('')
    expect(view.root.querySelectorAll('h2').length).toBeGreaterThan(5)
    expect(view.root.querySelectorAll('.groups a').length).toBeGreaterThan(5)
    await type(view, 'date')
    ;[...view.root.querySelectorAll('button')].find(button => button.textContent.includes('Show all'))!.click()
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(view.root.querySelector('input[name="find"]'))
  })
  test('a word nobody knows gets a sentence and the way back', async () => {
    const view = mount(Gallery)
    await type(view, 'xqzzy')
    expect(names(view)).toEqual([])
    expect(view.root.querySelector('[role="status"]')!.textContent).toContain('Nothing here is called “xqzzy”')
    ;[...view.root.querySelectorAll('button')].find(button => button.textContent.includes('Show all'))!.click()
    await nextTick()
    await nextTick()
    expect(names(view)).toHaveLength(all.entries.length)
  })
})

describe('the controls beside the stage', () => {
  test('write what is set into the code, and take it back', async () => {
    const { examples, ...piece } = all.piece('ui/Button')
    const view = mount(PlayGround, () => ({ page: { piece, examples } }))
    const code = (): string => view.root.querySelector('.code pre')!.textContent
    const plain = code()
    expect(plain).toContain('variant="primary"')
    const loading = [...view.root.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(each => each.textContent.trim() === 'loading')!
    loading.click()
    await nextTick()
    expect(code()).toMatch(/\sloading[\s>]/)
    loading.click()
    await nextTick()
    expect(code()).toBe(plain)
  })
  const field = (view: Mounted, name: string): HTMLInputElement => view.root.querySelector<HTMLInputElement>(`#set-${name}`)!
  async function write(view: Mounted, name: string, text: string): Promise<void> {
    const input = field(view, name)
    input.value = text
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
  }
  const open = (path: string): Mounted => { const { examples, ...piece } = all.piece(path); return mount(PlayGround, () => ({ page: { piece, examples } })) }
  const shown = ({ root }: Mounted): string => root.querySelector('.code pre')!.textContent
  const settle = (): Promise<unknown> => new Promise(done => setTimeout(done, 20))

  test('an emptied text the piece cannot do without is the one of the example, not a missing prop', async () => {
    const view = open('ui/blocks/Composer')
    await write(view, 'label', 'To the drivers')
    expect(shown(view)).toContain('label="To the drivers"')
    await write(view, 'label', '')
    expect(shown(view)).toContain('label="Message Morning round"')
    expect(field(view, 'label').placeholder).toBe('Message Morning round')
  })
  test('what stands for an empty field is a text without the marks of the card', () => {
    expect(field(open('ui/NumberField'), 'digits').placeholder).toBe('those of step')
  })
  test('a stage as narrow as a tablet or a phone is high enough for a list that opens as a sheet', async () => {
    const height = async (path: string, stage: string): Promise<string> => {
      const view = open(path)
      await view.router.push({ path: `/${path}`, query: { stage } })
      await nextTick()
      return view.root.querySelector('iframe')!.style.height
    }
    expect([await height('ui/TokenField', ''), await height('ui/TokenField', '768'), await height('ui/ValuePicker', '768'), await height('ui/Button', '768')]).toEqual(['340px', '520px', '520px', '240px'])
  })
  test('nothing can be set that the example does not answer', () => {
    const names = (path: string): string[] => [...open(path).root.querySelectorAll('.control code')].map(each => each.textContent)
    expect(names('ui/Table')).not.toContain('matching')
    expect(names('ui/Button')).not.toContain('label')
    expect(names('ui/blocks/Composer')).not.toContain('editing')
    // A link would take the stage away, a draft key puts another draft into the field with every letter.
    expect(names('ui/Button')).not.toContain('href')
    expect(names('ui/blocks/Composer')).not.toContain('draftKey')
    // What the example keeps itself (`v-model:open`) would say off beside an open palette, and hold it open when set.
    expect(names('ui/blocks/CommandPalette')).toEqual(['placeholder', 'initialText', 'storageKey', 'inline'])
    expect(names('ui/Pagination')).not.toContain('pageSize')
  })
  test('what is set stands in the address, and Reset takes it out of the example, the code and the address', async () => {
    const view = open('ui/Button')
    await view.router.push('/ui/Button')
    const plain = shown(view)
    ;[...view.root.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(each => each.textContent.trim() === 'block')!.click()
    const press = (text: string): void => [...view.root.querySelectorAll('button')].find(each => each.textContent.trim() === text)!.click()
    press('Dark')
    await settle()
    expect(view.router.currentRoute.value.query).toEqual({ stage: 'dark', props: '{"block":true}' })
    press('Reset')
    await settle()
    expect(shown(view)).toBe(plain)
    expect(view.router.currentRoute.value.query).toEqual({})
    // The button is gone: whoever pressed it with the keyboard stands on the next one.
    expect((document.activeElement as HTMLElement).getAttribute('aria-label')).toMatch(/again$/)
  })
  test('the way back from another piece finds what was set, and nothing of one gets into the address of the other', async () => {
    const pageOf = (path: string) => { const { examples, ...piece } = all.piece(path); return { piece, examples } }
    // As PiecePage has it: the address changes first, the page follows when it is loaded.
    const page = shallowRef(pageOf('ui/Button'))
    const view = mount(PlayGround, () => ({ page: page.value }))
    await view.router.push('/ui/Button')
    ;[...view.root.querySelectorAll<HTMLButtonElement>('[role="switch"]')].find(each => each.textContent.trim() === 'block')!.click()
    await settle()
    const before = view.router.currentRoute.value.fullPath
    expect(before).toContain('block')
    await view.router.push('/ui/Table')
    await settle()
    page.value = pageOf('ui/Table')
    await settle()
    expect(view.router.currentRoute.value.fullPath).toBe('/ui/Table')
    await view.router.push(before)
    await settle()
    page.value = pageOf('ui/Button')
    await settle()
    expect(view.router.currentRoute.value.fullPath).toBe(before)
    expect(shown(view)).toMatch(/\sblock[\s>]/)
  })
  test('the way back to the same piece puts on the stage what its address says', async () => {
    const view = open('ui/blocks/Composer')
    await view.router.push('/ui/blocks/Composer')
    await write(view, 'label', 'Saves the order')
    await settle()
    const before = view.router.currentRoute.value.fullPath
    expect(shown(view)).toContain('label="Saves the order"')
    await view.router.push({ query: { props: JSON.stringify({ label: 'Prints it' }), code: 'file' } })
    await nextTick()
    expect(shown(view)).toContain('label="Prints it"')
    expect(shown(view)).toContain('<template>')
    await view.router.push(before)
    await nextTick()
    expect(shown(view)).toContain('label="Saves the order"')
    expect(shown(view)).not.toContain('<template>')
  })
  test('an example built with more than its piece names the command that brings all of it', () => {
    expect(open('ui/Button').root.querySelector('.needs')).toBeNull()
    const view = open('ui/Table')
    expect(view.root.querySelector('.needs')?.textContent).toContain('node copy.mjs Table EmptyState Input undo')
  })
  test('a panel that needs more room than the frame has gets it, until another width stands there', async () => {
    const view = open('ui/DateField')
    await settle()
    const frame = view.root.querySelector<HTMLIFrameElement>('iframe')!
    const said = async (data: object): Promise<string> => {
      window.dispatchEvent(Object.assign(new Event('message'), { origin: location.origin, source: frame.contentWindow, data: { from: 'stage', ...data } }))
      await settle()
      return frame.style.height
    }
    expect([await said({ height: 448 }), await said({ room: { from: 49, to: 524 } }), await said({ height: 448 }), await said({ room: { from: 49, to: 300 } }), await said({ room: { from: 49, to: 2000 } })]).toEqual(['496px', '524px', '524px', '524px', '820px'])
    view.root.querySelectorAll<HTMLInputElement>('.widths input').forEach(input => { if (input.value === '390') input.click() })
    await settle()
    expect(frame.style.height).toBe('520px')
  })
  test('a sheet from the bottom finds the frame as high as what it holds, up to the screen of a phone, and says where it begins', () => {
    // It fits, it needs more, it needs more than there is.
    expect([roomOfSheet(300, 520), roomOfSheet(600, 520), roomOfSheet(782, 520), roomOfSheet(782, 820)]).toEqual([{ from: 220, to: 520 }, { from: 67, to: 667 }, { from: 82, to: 820 }, { from: 82, to: 820 }])
  })
})
