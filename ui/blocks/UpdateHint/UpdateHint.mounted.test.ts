import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { defineComponent, h, ref } from 'vue'
import { useRouter, type Router } from 'vue-router'
import { mount, settle } from '../../../scripts/test/mount'
import { isShown, usePopovers } from '../../../scripts/test/popover'
import UpdateHint from './UpdateHint.vue'

usePopovers()
beforeEach(() => sessionStorage.clear())
/** What stands on the page beside the hint; gone after each test. */
const page: (() => void)[] = []
afterEach(() => { for (const clean of page.splice(0)) clean() })

function hint(props: Record<string, unknown> = {}) {
  const latest = ref<string | undefined>('2.4.1')
  const loads: (string | undefined)[] = []
  let router!: Router
  const view = mount(defineComponent(() => {
    router = useRouter()
    return () => h(UpdateHint, { version: '2.4.1', latest: latest.value, reload: (href?: string) => void loads.push(href), ...props })
  }))
  return { ...view, latest, loads, router }
}
const panel = (root: HTMLElement): HTMLElement | null => root.querySelector('[popover]')
const opener = (root: HTMLElement): HTMLElement | null => root.querySelector('.ui-update-hint__button')
const reload = (root: HTMLElement): HTMLElement => root.querySelector('[data-action="reload"]')!
const goTo = (root: HTMLElement): HTMLElement | undefined => [...panel(root)!.querySelectorAll('button')].find((each) => each.textContent?.trim() === 'Go to the field')
/** Vue drops an event of the millisecond its listener was attached in. */
async function press(element: HTMLElement | null): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 2))
  element!.click()
  await settle()
}
function type(field: HTMLTextAreaElement, text: string): void {
  field.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
}
function write(html: string, text: string, before = ''): HTMLTextAreaElement {
  const box = document.createElement('div')
  box.innerHTML = html
  document.body.append(box)
  page.push(() => box.remove())
  const field = box.querySelector<HTMLTextAreaElement>('textarea, input')!
  field.value = before
  type(field, text)
  return field
}

describe('UpdateHint', () => {
  test('nothing for the same version, a Button for another one, and which one behind it', async () => {
    const { root, latest, loads } = hint()
    await settle()
    expect(opener(root)).toBeNull()
    latest.value = '2.5.0'
    await settle()
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Version 2.5.0 is ready')
    await press(opener(root))
    expect(isShown(panel(root)!)).toBe(true)
    expect(panel(root)!.textContent).toContain('This page still runs 2.4.1.')
    expect(reload(root).textContent).toContain('Reload')
    await press(reload(root))
    expect(loads).toEqual([undefined])
    expect(reload(root).getAttribute('aria-busy')).toBe('true')
  })

  test('an older version is not called new, and a commit is no number', async () => {
    const { root, latest } = hint({ version: '2.5.0' })
    await settle()
    expect(panel(root)!.textContent).toContain('Version 2.4.1 is running again')
    latest.value = 'a1b2c3d'
    await settle()
    expect(panel(root)!.textContent).toContain('A new version is ready')
  })

  test('typed text is named before it is lost', async () => {
    const { root, latest, loads } = hint()
    await settle()
    latest.value = '2.5.0'
    await settle()
    const field = write('<label for="note">Delivery note</label><textarea id="note"></textarea>', 'Ring twice')
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('What you typed in “Delivery note” is lost')
    expect(reload(root).textContent).toContain('Reload anyway')
    // A second Enter must not lose it: the focus is on the way back.
    expect(document.activeElement).toBe(goTo(root)!)
    // The way back to it, instead of a search for what was meant.
    await press(goTo(root)!)
    expect(isShown(panel(root)!)).toBe(false)
    expect(document.activeElement).toBe(field)
    expect(loads).toEqual([])
    await press(opener(root))
    await press(reload(root))
    expect(loads).toHaveLength(1)
    field.value = ''
  })

  test('the version came by itself while the panel was open: the focus goes on to what stands beside it', async () => {
    const latest = ref('2.5.0')
    const { root } = mount(defineComponent(() => () => h('header', [h(UpdateHint, { version: '2.4.1', latest: latest.value }), h('button', { id: 'search' }, 'Search')])))
    await settle()
    opener(root)!.focus()
    await press(opener(root))
    reload(root).focus()
    latest.value = '2.4.1'
    await settle(4)
    expect(panel(root)).toBeNull()
    expect(document.activeElement?.id).toBe('search')
  })

  test('a field outside a form counts, one that was emptied counts, and the last one typed in is named with the number of the others', async () => {
    const { root } = hint({ latest: '2.5.0' })
    await settle()
    const customer = write('<label for="customer">Customer</label><input id="customer">', 'Lindgrün')
    write('<label for="note">Delivery note</label><textarea id="note"></textarea>', '', 'Ring twice')
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('What you typed in “Delivery note” and in one more field is lost')
    await press(goTo(root)!)
    type(customer, 'Lindgrün, Leipzig')
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('What you typed in “Customer” and in one more field is lost')
  })

  test('emptied by the page it was saved, and the same words typed again are new', async () => {
    const { root } = hint({ latest: '2.5.0' })
    await settle()
    const field = write('<label for="note">Delivery note</label><textarea id="note"></textarea>', 'Ring twice, please', 'Ring twice')
    // Sent with Enter: the focus stays in it, so nobody comes to it anew.
    field.value = ''
    await press(opener(root))
    expect(reload(root).textContent).not.toContain('anyway')
    await press(opener(root))
    field.dispatchEvent(new InputEvent('beforeinput', { bubbles: true }))
    field.value = 'Ring twice'
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('What you typed in “Delivery note” is lost')
  })

  test('two builds of one number are told apart without it', async () => {
    const { root } = hint({ version: '2.5.0+a1', latest: '2.5.0+b2' })
    await settle()
    expect(panel(root)!.textContent).toContain('A new version is ready')
    expect(panel(root)!.textContent).not.toContain('2.5.0')
  })

  test('the answer to a slow question does not take back what was pushed meanwhile', async () => {
    let answer!: (version: string) => void
    const latest = ref<string>()
    const { root } = mount(defineComponent(() => () => h(UpdateHint, { version: '2.4.1', latest: latest.value, check: () => new Promise<string>((done) => { answer = done }) })))
    document.dispatchEvent(new Event('visibilitychange'))
    await settle()
    latest.value = '2.6.0'
    await settle()
    answer('2.5.0')
    await settle()
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Version 2.6.0 is ready')
  })

  test('nor does it when somebody else asked along after that', async () => {
    let answer!: (version: string) => void
    const latest = ref<string>()
    const { root } = mount(defineComponent(() => () => h(UpdateHint, { version: '2.4.1', latest: latest.value, check: () => new Promise<string>((done) => { answer = done }) })))
    document.dispatchEvent(new Event('visibilitychange'))
    await settle()
    latest.value = '2.6.0'
    await settle()
    document.dispatchEvent(new Event('visibilitychange'))
    answer('2.5.0')
    await settle()
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Version 2.6.0 is ready')
  })

  test('another field than the ones that were said is said first, also when there are as many', async () => {
    const { root, loads } = hint({ latest: '2.5.0' })
    await settle()
    const [customer, street, note] = ['Customer', 'Street', 'Note'].map((name) => write(`<label for="${name}">${name}</label><input id="${name}">`, ''))
    type(customer!, 'Lindgrün')
    type(note!, 'Ring twice')
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('“Note” and in one more field')
    type(customer!, '')
    type(street!, 'Weir 3')
    type(note!, 'Ring twice.')
    await press(reload(root))
    expect(loads).toEqual([])
    await press(reload(root))
    expect(loads).toHaveLength(1)
  })

  test('a reload of the application that takes long is not started twice', async () => {
    const real = globalThis.setTimeout
    globalThis.setTimeout = ((run: () => void, ms?: number) => real(run, ms === 10_000 ? 5 : ms)) as typeof setTimeout
    page.push(() => { globalThis.setTimeout = real })
    let answer!: () => void
    const { root } = hint({ latest: '2.5.0', reload: () => new Promise<void>((done) => { answer = done }) })
    await settle()
    await press(opener(root))
    await press(reload(root))
    await new Promise((done) => real(done, 30))
    expect(reload(root).getAttribute('aria-busy')).toBe('true')
    // It has asked the browser, and the page is still here: it can be tried again.
    answer()
    await new Promise((done) => real(done, 30))
    expect(reload(root).getAttribute('aria-busy')).toBeNull()
  })

  test('a reload that fails leaves the Button as it was, and the page guarded', async () => {
    const guard = (event: Event): void => event.preventDefault()
    const { root } = hint({ latest: '2.5.0', reload: () => Promise.reject(new Error('offline')) })
    await settle()
    await press(opener(root))
    await press(reload(root))
    expect(reload(root).getAttribute('aria-busy')).toBeNull()
    window.addEventListener('beforeunload', guard)
    page.push(() => window.removeEventListener('beforeunload', guard))
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
  })

  test('a failure is said in the panel, and gone when it is opened again', async () => {
    const { root } = hint({ latest: '2.5.0', reload: () => Promise.reject(new Error('offline')) })
    await settle()
    await press(opener(root))
    await press(reload(root))
    expect(panel(root)!.querySelector('[role="alert"]')?.textContent).toContain('The new version could not be loaded.')
    await press(opener(root))
    await press(opener(root))
    expect(panel(root)!.querySelector('[role="alert"]')).toBeNull()
  })

  test('whoever goes on working while it is on its way is asked again before the page goes', async () => {
    const guard = (event: Event): void => event.preventDefault()
    window.addEventListener('beforeunload', guard)
    page.push(() => window.removeEventListener('beforeunload', guard))
    const { root } = hint({ latest: '2.5.0', reload: () => new Promise(() => undefined) })
    await settle()
    await press(opener(root))
    await press(reload(root))
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
  })

  test('a search, an emptied field and one that is gone lose nothing', async () => {
    const { root } = hint({ latest: '2.5.0' })
    await settle()
    write('<form><input type="search"></form>', 'linde')
    write('<textarea></textarea>', 'x').value = ''
    write('<textarea></textarea>', 'gone').remove()
    await press(opener(root))
    expect(reload(root).textContent).not.toContain('anyway')
  })

  test('a page that would hold the browser back is asked as the browser asks it', async () => {
    const guard = (event: Event): void => event.preventDefault()
    window.addEventListener('beforeunload', guard)
    page.push(() => window.removeEventListener('beforeunload', guard))
    const { root } = hint({ latest: '2.5.0' })
    await settle()
    await press(opener(root))
    expect(panel(root)!.textContent).toContain('Something on this page is not saved.')
    expect(goTo(root)).toBeUndefined()
    // No field to go to: the focus is still on what loses nothing.
    expect(document.activeElement?.textContent?.trim()).toBe('Keep working')
    // After "Reload anyway" the browser does not ask the same again; what leaves the page later is asked.
    await press(reload(root))
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false)
  })

  test('something else than what was said is said first, too', async () => {
    const dirty = ref(false)
    const { root, loads } = hint({ latest: '2.5.0', unsaved: () => dirty.value })
    await settle()
    write('<label for="note">Delivery note</label><textarea id="note"></textarea>', 'Ring twice')
    await press(opener(root))
    dirty.value = true
    await press(reload(root))
    expect(loads).toEqual([])
    expect(panel(root)!.textContent).toContain('Something on this page is not saved.')
    await press(reload(root))
    expect(loads).toHaveLength(1)
  })

  test('what came to be unsaved while it stood open is said first', async () => {
    const dirty = ref(false)
    const { root, loads } = hint({ latest: '2.5.0', unsaved: () => dirty.value })
    await settle()
    await press(opener(root))
    dirty.value = true
    reload(root).focus()
    await press(reload(root))
    expect(loads).toEqual([])
    expect(reload(root).textContent).toContain('Reload anyway')
    expect(document.activeElement?.textContent?.trim()).toBe('Keep working')
    await press(reload(root))
    expect(loads).toHaveLength(1)
  })

  test('with the next page only where that was asked for, once, and never over something typed', async () => {
    const { root, router, loads } = hint({ latest: '2.5.0', withNextPage: true })
    await settle(6)
    const field = write('<textarea></textarea>', 'half a sentence')
    await router.push('/orders')
    expect(loads).toEqual([])
    field.value = ''
    await router.push('/orders?tab=paid')
    expect(loads).toEqual([])
    await router.push('/customers?q=linde')
    expect(loads).toEqual(['/customers?q=linde'])
    // The server handed out the old build again: from here on the pages open as ever.
    await router.push('/customers')
    expect(loads).toHaveLength(1)
    expect(router.currentRoute.value.path).toBe('/customers')
    expect(opener(root)).not.toBeNull()

    // It could not be loaded: the page that was asked for opens all the same.
    sessionStorage.clear()
    const failing = hint({ latest: '2.5.0', withNextPage: true, reload: () => Promise.reject(new Error('offline')) })
    await settle(6)
    await failing.router.push('/orders')
    expect(failing.router.currentRoute.value.path).toBe('/orders')

    const plain = hint({ latest: '2.6.0' })
    await settle(6)
    await plain.router.push('/orders')
    expect(plain.loads).toEqual([])
  })
})
