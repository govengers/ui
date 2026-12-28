// The gallery and the stage as somebody uses them: typing, choosing, setting a prop.
import { join } from 'node:path'
import { beforeAll, describe, expect, mock, test } from 'bun:test'
import { nextTick, ref, type Component } from 'vue'
import { collect } from '../../../../scripts/pieces/data'
import { groups as every } from '../../../../scripts/cards'
import { mount, type Mounted } from '../../../../scripts/test/mount'

const all = collect(join(import.meta.dir, '..', '..', '..', '..'))
const [first] = all.entries
let Gallery: Component
let PlayGround: Component

beforeAll(async () => {
  // Nothing comes near a screen that is not there: the tiles stay without their pictures.
  Object.assign(globalThis, { IntersectionObserver: class { observe(): void {} unobserve(): void {} disconnect(): void {} } })
  mock.module('virtual:pieces', () => ({ pieces: all.entries, groups: every.filter(group => all.entries.some(entry => entry.group === group)) }))
  mock.module('virtual:previews', () => ({ previews: {}, pages: {} }))
  // The look of a document comes through Vite, and there is none here.
  const worn = { theme: ref('light'), density: ref('comfortable'), motion: ref('system') }
  mock.module(join(import.meta.dir, '..', '..', 'presets.ts'), () => ({ ...worn, preset: ref('neutral') }))
  mock.module(join(import.meta.dir, '..', 'appearance.ts'), () => ({ ...worn, look: ref('neutral'), looks: [{ preset: 'neutral' }, { preset: 'ledger' }], titleOf: (look: string) => look }))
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
    expect(view.root.querySelector('.tile')!.textContent).toContain('side panel')
    expect(view.root.querySelectorAll('h2')).toHaveLength(0)
  })
  test('shows what to take instead of something that is not here', async () => {
    const view = mount(Gallery)
    await type(view, 'carousel')
    expect(view.root.querySelector('[role="status"]')!.textContent).toContain('No carousel here.')
    expect(names(view)).toContain('Pagination')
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
  test('a group chosen while something is typed is where the page goes, and "Show all" leaves the person in the field', async () => {
    const view = mount(Gallery)
    await type(view, 'date')
    await new Promise(done => setTimeout(done, 20))
    view.root.querySelector<HTMLAnchorElement>('.groups a[href*="#"]')!.click()
    await new Promise(done => setTimeout(done, 20))
    expect(view.root.querySelector<HTMLInputElement>('input[name="find"]')!.value).toBe('')
    expect(view.root.querySelectorAll('h2').length).toBeGreaterThan(5)
    expect(view.router.currentRoute.value.hash).not.toBe('')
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
})
