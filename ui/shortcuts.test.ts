// shortcuts: what a key press means, on other keyboards, in fields, under a dialog.
import { afterEach, describe, expect, jest, test } from 'bun:test'
import { computed, defineComponent, h, KeepAlive, nextTick, ref, shallowRef, type VNodeChild } from 'vue'
import { mount, settle, type Mounted } from '../scripts/test/mount'
import Dialog from './Dialog/Dialog.vue'
import { ariaKeys, keyName, shortcuts, singleKeys, useShortcuts, worksNow, type Keys, type Shortcut } from './shortcuts'

let view: Mounted | undefined
const platform = navigator.platform
afterEach(() => {
  view?.unmount()
  view = undefined
  singleKeys.value = true
  jest.useRealTimers()
  on(platform)
})
function on(value: string): void {
  Object.defineProperty(navigator, 'platform', { value, configurable: true })
}

let ran: string[] = []
/** Shortcuts that write down that they ran. */
const does = (...keys: (Keys | { keys: Keys; when?: boolean; repeat?: boolean; inFields?: boolean })[]): Shortcut[] =>
  keys.map((each) => {
    const one = typeof each === 'string' ? { keys: each } : each
    return { label: String(one.keys), run: () => void ran.push(String(one.keys)), ...one } as Shortcut
  })
function page(list: Shortcut[] | (() => Shortcut[]), inner: () => VNodeChild = () => [h('input'), h('button', 'Save')]): HTMLElement {
  ran = []
  view = mount(defineComponent(() => {
    useShortcuts('Page', list)
    return () => h('main', inner() as VNodeChild[])
  }))
  return view.root
}
/** One key, as a browser reports it. The answer tells whether the browser was kept from its own meaning. */
function press(key: string, init: KeyboardEventInit & { altGraph?: boolean; keyCode?: number } = {}, target: Element = document.body): boolean {
  const { altGraph, ...rest } = init
  const event = new KeyboardEvent('keydown', { key, code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : '', bubbles: true, cancelable: true, ...rest })
  if (altGraph) event.getModifierState = (name) => name === 'AltGraph'
  target.dispatchEvent(event)
  return event.defaultPrevented
}

describe('a key', () => {
  test('runs what it stands for and keeps the browser out of it; any other key is the browser\'s', () => {
    page(does('j', 'arrowdown', 'mod+s', 'shift+j', 'space'))
    expect([press('j'), press('ArrowDown'), press('s', { ctrlKey: true }), press('J', { shiftKey: true }), press(' ')]).toEqual([true, true, true, true, true])
    expect(ran).toEqual(['j', 'arrowdown', 'mod+s', 'shift+j', 'space'])
    expect([press('k'), press('s'), press('j', { ctrlKey: true }), press('j', { altKey: true }), press('ArrowDown', { shiftKey: true })]).toEqual([false, false, false, false, false])
    expect(ran.length).toBe(5)
  })
  test('counts with Caps Lock on', () => {
    page(does('j'))
    press('J')
    expect(ran).toEqual(['j'])
  })
  test('held runs once, and the browser still does not save the page; a list goes on', () => {
    page(does('mod+s', { keys: 'j', repeat: true }))
    press('s', { ctrlKey: true })
    expect(press('s', { ctrlKey: true, repeat: true })).toBe(true)
    press('j')
    press('j', { repeat: true })
    expect(ran).toEqual(['mod+s', 'j', 'j'])
  })
  test('does nothing while `when` is false, and leaves the key alone', () => {
    const waits = ref(false)
    page(() => does({ keys: 'a', when: waits.value }))
    expect(press('a')).toBe(false)
    waits.value = true
    expect(press('a')).toBe(true)
  })
  test('that a piece on the page used already is not used twice', () => {
    const root = page(does('arrowdown'))
    root.querySelector('button')!.addEventListener('keydown', (event) => event.preventDefault())
    press('ArrowDown', {}, root.querySelector('button')!)
    expect(ran).toEqual([])
  })
  test('is gone with its component, also while that is kept alive out of sight', async () => {
    const shown = ref(true)
    const Inbox = defineComponent(() => { useShortcuts('Inbox', does('e')); return () => h('p') })
    ran = []
    view = mount(defineComponent(() => () => h(KeepAlive, null, { default: () => (shown.value ? h(Inbox) : undefined) })))
    press('e')
    shown.value = false
    await nextTick()
    press('e')
    expect([ran, shortcuts.value]).toEqual([['e'], []])
    shown.value = true
    await nextTick()
    press('e')
    expect(ran).toEqual(['e', 'e'])
    view.unmount()
    view = undefined
    expect(press('e')).toBe(false)
  })
})

describe('while somebody writes', () => {
  test('nothing runs in a field, except what asked for it', () => {
    const root = page([...does('j', 'mod+z', '/'), ...does({ keys: 'mod+enter', inFields: true })])
    const field = root.querySelector('input')!
    expect([press('j', {}, field), press('z', { ctrlKey: true }, field), press('/', {}, field), press('Enter', { ctrlKey: true }, field)]).toEqual([false, false, false, true])
    expect(ran).toEqual(['mod+enter'])
  })
  test('that is any place for text, and not a tick box', () => {
    const root = page(does('j'), () => [h('textarea'), h('select'), h('p', { contenteditable: 'true' }, h('b')), h('input', { type: 'search' }), h('input', { type: 'checkbox' })])
    for (const field of root.querySelectorAll('textarea, select, b, input[type="search"]')) press('j', {}, field)
    expect(ran).toEqual([])
    press('j', {}, root.querySelector('[type="checkbox"]')!)
    expect(ran).toEqual(['j'])
  })
  test('nothing runs while an input method composes, also for the key that ends it', () => {
    page(does('j', { keys: 'mod+enter', inFields: true }, 'enter'))
    press('j', { isComposing: true })
    press('Enter', { ctrlKey: true, isComposing: true })
    press('Enter', { keyCode: 229 })
    expect(ran).toEqual([])
  })
})

describe('what the focused element does itself', () => {
  test('Enter and Space press a button, letters look for an entry in a menu', () => {
    const root = page(does('enter', 'space', 'j'), () => [h('button', 'Save'), h('div', { role: 'menu' }, h('div', { role: 'menuitem', tabindex: -1 }))])
    press('Enter', {}, root.querySelector('button')!)
    press(' ', {}, root.querySelector('button')!)
    press('j', {}, root.querySelector('[role="menuitem"]')!)
    expect(ran).toEqual([])
    press('j', {}, root.querySelector('button')!)
    expect(ran).toEqual(['j'])
  })
  test('unless the list asks for the letter itself', () => {
    ran = []
    view = mount(defineComponent(() => {
      const list = ref<HTMLElement | null>(null)
      useShortcuts('List', does('j'), { scope: list })
      return () => h('ul', { ref: list, role: 'listbox', tabindex: 0 })
    }))
    press('j', {}, view.root.querySelector('ul')!)
    expect(ran).toEqual(['j'])
  })
  test('a menu in a row of that list keeps its letters', () => {
    ran = []
    view = mount(defineComponent(() => {
      const list = ref<HTMLElement | null>(null)
      useShortcuts('List', does('j'), { scope: list })
      return () => h('div', { ref: list }, [h('button', 'Row'), h('div', { role: 'menu' }, h('div', { role: 'menuitem', tabindex: -1 }))])
    }))
    press('j', {}, view.root.querySelector('[role="menuitem"]')!)
    expect(ran).toEqual([])
    press('j', {}, view.root.querySelector('button')!)
    expect(ran).toEqual(['j'])
  })
  test('Escape closes an open panel first', () => {
    const root = page(does('escape'), () => h('div', { popover: 'auto' }))
    const panel = root.querySelector('div')!
    let open = true
    panel.matches = (selector) => selector === ':popover-open' && open
    press('Escape')
    expect(ran).toEqual([])
    open = false
    press('Escape')
    expect(ran).toEqual(['escape'])
  })
})

describe('two keys after each other', () => {
  test('run together, within a second; the first alone does nothing', () => {
    jest.useFakeTimers()
    page(does('g i', 'g t', 'i'))
    expect(press('g')).toBe(true)
    expect(ran).toEqual([])
    press('t')
    expect(ran).toEqual(['g t'])
    press('g')
    press('i')
    press('g')
    jest.advanceTimersByTime(1001)
    press('i')
    expect(ran).toEqual(['g t', 'g i', 'i'])
  })
  test('a first key that is held begins once: the second counts from the press', () => {
    jest.useFakeTimers()
    page(does('g i', 'i'))
    press('g')
    for (let held = 0; held < 10; held++) {
      jest.advanceTimersByTime(200)
      expect(press('g', { repeat: true })).toBe(true)
    }
    press('i')
    expect(ran).toEqual(['i'])
  })
  test('the same letter twice is two presses, and not one that is held', () => {
    page(does({ keys: 'g g', repeat: true }))
    press('g')
    expect([press('g', { repeat: true }), press('g', { repeat: true }), ran.length]).toEqual([true, true, 0])
    press('g')
    expect(ran).toEqual(['g g'])
  })
  test('the second key held on is still the pair, and not what it means alone', () => {
    page(does('g j', { keys: 'j', repeat: true }))
    press('g')
    press('j')
    expect([press('j', { repeat: true }), press('j', { repeat: true }), ran]).toEqual([true, true, ['g j']])
    press('j')
    press('j', { repeat: true })
    expect(ran).toEqual(['g j', 'j', 'j'])
  })
  test('begun on a page that is kept and left, they do not end when it comes back', async () => {
    ran = []
    const here = ref(true)
    const View = defineComponent(() => {
      useShortcuts('Orders', does('g i'))
      return () => h('p', 'Orders')
    })
    view = mount(defineComponent(() => () => h(KeepAlive, () => (here.value ? h(View) : h('p')))))
    press('g')
    here.value = false
    await nextTick()
    here.value = true
    await nextTick()
    press('i')
    expect(ran).toEqual([])
    press('g')
    press('i')
    expect(ran).toEqual(['g i'])
  })
  test('begun in one part of the page they do not end in another, that came meanwhile', async () => {
    ran = []
    const at = ref('one')
    const View = defineComponent((props: { name: string }) => {
      useShortcuts(props.name, [{ keys: 'g i', label: props.name, run: () => void ran.push(props.name) }])
      return () => h('p', props.name)
    }, { props: ['name'] })
    view = mount(defineComponent(() => () => h(View, { key: at.value, name: at.value })))
    press('g')
    at.value = 'two'
    await nextTick()
    press('i')
    expect(ran).toEqual([])
    press('g')
    press('i')
    expect(ran).toEqual(['two'])
  })
  test('are over when a piece had a use for the key between them', () => {
    page(does('g i'))
    press('g')
    const own = (event: Event) => event.preventDefault()
    document.body.addEventListener('keydown', own, { once: true })
    press('x')
    press('i')
    expect(ran).toEqual([])
  })
  test('a second key that belongs to nothing means what it means alone', () => {
    page(does('g i', 'j'))
    press('g')
    press('Shift', { shiftKey: true })
    press('j')
    press('i')
    expect(ran).toEqual(['j'])
  })
})

describe('where two answer to the same key', () => {
  test('the part of the page that holds the focus does, then the later one', () => {
    ran = []
    const log = (name: string): Shortcut[] => [{ keys: 'e', label: name, run: () => void ran.push(name) }]
    const Part = defineComponent((props: { name: string }, { slots }) => {
      const root = ref<HTMLElement | null>(null)
      useShortcuts(props.name, log(props.name), { scope: root })
      return () => h('div', { ref: root, id: props.name, tabindex: -1 }, slots['default']?.())
    }, { props: ['name'] })
    view = mount(defineComponent(() => {
      useShortcuts('page', log('page'))
      return () => h('main', [h(Part, { name: 'outer' }, { default: () => h(Part, { name: 'inner' }) }), h(defineComponent(() => { useShortcuts('later', log('later')); return () => h('p') }))])
    }))
    press('e', {}, document.getElementById('inner')!)
    press('e', {}, document.getElementById('outer')!)
    press('e')
    expect(ran).toEqual(['inner', 'outer', 'later'])
  })
})

test('turned off in the inner part, a key goes on to the wider one: Escape unticks, then closes', () => {
  ran = []
  const ticked = ref(true)
  view = mount(defineComponent(() => {
    const list = ref<HTMLElement | null>(null)
    useShortcuts('Page', [{ keys: 'escape', label: 'Close', run: () => void ran.push('close') }])
    useShortcuts('List', () => [{ keys: 'escape', label: 'Untick', run: () => { ran.push('untick'); ticked.value = false }, when: ticked.value }], { scope: list })
    return () => h('ul', { ref: list }, h('button', 'Invoice'))
  }))
  press('Escape', {}, view.root.querySelector('button')!)
  press('Escape', {}, view.root.querySelector('button')!)
  expect(ran).toEqual(['untick', 'close'])
})

test('keys of a dialog that is not drawn (`within`) do nothing on the page, and nobody reads of them', async () => {
  ran = []
  const open = ref(true)
  view = mount(defineComponent(() => {
    const body = ref<HTMLElement | null>(null)
    useShortcuts('Send', does('mod+enter'), { within: body })
    return () => h('main', open.value ? [h('div', { ref: body })] : [])
  }))
  press('Enter', { ctrlKey: true })
  expect([ran, shortcuts.value.length]).toEqual([['mod+enter'], 1])
  open.value = false
  await nextTick()
  press('Enter', { ctrlKey: true })
  expect([ran, shortcuts.value.length]).toEqual([['mod+enter'], 0])
})

test('keys of a part of the page that is not there (`scope`) are not read of either', async () => {
  ran = []
  const open = ref(true)
  view = mount(defineComponent(() => {
    const editor = ref<HTMLElement | null>(null)
    useShortcuts('Editor', does('mod+enter'), { scope: editor })
    return () => h('main', open.value ? [h('div', { ref: editor, tabindex: -1 })] : [])
  }))
  await nextTick()
  expect(shortcuts.value.map(({ group }) => group)).toEqual(['Editor'])
  open.value = false
  await nextTick()
  expect(shortcuts.value).toEqual([])
})

test('an entry without `run` stands in the overview and leaves the key to the piece that has the focus', () => {
  ran = []
  view = mount(defineComponent(() => {
    useShortcuts('Page', does('p'))
    useShortcuts('Board', [{ keys: 'p', label: 'Plan' }, { keys: 'space', label: 'Lift' }])
    return () => h('main')
  }))
  expect([press(' '), press('p'), ran]).toEqual([false, true, ['p']])
  expect(shortcuts.value.map(({ group, shortcuts: list }) => [group, list.length])).toEqual([['Page', 1], ['Board', 2]])
})

test('F2 and Shift F2 are two keys, whichever came first', () => {
  for (const keys of [['f2', 'shift+f2'], ['shift+f2', 'f2']] as const) {
    page(does(...keys))
    press('F2')
    press('F2', { shiftKey: true })
    expect(ran).toEqual(['f2', 'shift+f2'])
    view!.unmount()
  }
})

test('a list to choose from in a panel keeps its letters from the part of the page around it', () => {
  ran = []
  view = mount(defineComponent(() => {
    const pane = ref<HTMLElement | null>(null)
    useShortcuts('Pane', does('j'), { scope: pane })
    return () => h('section', { ref: pane }, h('div', { popover: 'manual' }, h('ul', { role: 'listbox', tabindex: 0 })))
  }))
  expect([press('j', {}, view.root.querySelector('ul')!), ran]).toEqual([false, []])
})

test('a letter alone is for the panel the focus is in or for what is around it, not for the page behind it', () => {
  ran = []
  const Record = defineComponent(() => { useShortcuts('Record', does('a', 'mod+s', 'g l')); return () => h('article') })
  const Bell = defineComponent(() => { useShortcuts('Bell', does('m')); return () => h('div', [h('div', { popover: 'auto' }, h('button', 'Read'))]) })
  view = mount(defineComponent(() => { useShortcuts('App', does('n')); return () => h('main', [h(Bell), h(Record)]) }))
  const inside = view.root.querySelector('button')!
  expect(press('a', {}, inside)).toBe(false)
  for (const key of ['m', 'n', 'g', 'l']) press(key, {}, inside)
  press('s', { ctrlKey: true }, inside)
  expect(ran).toEqual(['m', 'n', 'g l', 'mod+s'])
  press('a')
  expect(ran.at(-1)).toBe('a')
})

test('under an open dialog the page is silent; what stands in the dialog is not', async () => {
  const open = ref(false)
  const Form = defineComponent(() => { useShortcuts('Form', does({ keys: 'mod+enter', inFields: true })); return () => h('input') })
  page(does('j', 'mod+enter'), () => h(Dialog, { modelValue: open.value, title: 'New supplier', 'onUpdate:modelValue': (to: boolean | undefined) => (open.value = to ?? false) }, { default: () => h(Form) }))
  press('j')
  open.value = true
  await settle(2)
  const field = view!.root.querySelector('dialog input')!
  press('j', {}, view!.root.querySelector('dialog')!)
  press('Enter', { ctrlKey: true }, field)
  expect(ran).toEqual(['j', 'mod+enter'])
  open.value = false
  await settle(2)
  press('j')
  expect(ran.length).toBe(3)
})

test('what stands in a dialog that is closed answers to nothing, though it came later', async () => {
  const open = ref(false)
  const Form = defineComponent(() => { useShortcuts('Form', [{ keys: 'mod+enter', label: 'Send', inFields: true, run: () => void ran.push('form') }]); return () => h('input') })
  const root = page([{ keys: 'mod+enter', label: 'Send', inFields: true, run: () => void ran.push('page') }], () => [h('input', { class: 'reply' }), h(Dialog, { modelValue: open.value, title: 'New supplier' }, { default: () => h(Form) })])
  await settle(2)
  const send = (selector: string): boolean => press('Enter', { ctrlKey: true }, root.querySelector(selector)!)
  send('.reply')
  open.value = true
  await settle(2)
  send('dialog input')
  open.value = false
  await settle(2)
  send('.reply')
  expect(ran).toEqual(['page', 'form', 'page'])
})

test('what is inert answers to nothing: a page that is covered by something that is no dialog', async () => {
  const covered = ref(true)
  const Review = defineComponent(() => { useShortcuts('Review', [{ keys: 'mod+enter', label: 'Approve', inFields: true, run: () => void ran.push('approve') }]); return () => h('input') })
  const root = page(does('?'), () => [h('section', { inert: covered.value || undefined }, [h(Review)]), h('aside', [h('button', 'Close')])])
  const approve = (): boolean => press('Enter', { ctrlKey: true }, root.querySelector('aside button')!)
  expect([approve(), shortcuts.value.map(({ group }) => group)]).toEqual([false, ['Page']])
  press('?')
  covered.value = false
  await settle(2)
  expect([approve(), ran]).toEqual([true, ['?', 'approve']])
})

test('a component that renders no element has its keys, too', () => {
  ran = []
  view = mount(defineComponent(() => { useShortcuts('Page', does('j')); return () => null }))
  expect([press('j'), shortcuts.value.length]).toEqual([true, 1])
})

test('keys whose `scope` is in a dialog that is closed are not listed either', async () => {
  const open = ref(false)
  const field = shallowRef<HTMLElement | null>(null)
  view = mount(defineComponent(() => {
    useShortcuts('Reply', does('mod+b'), { scope: field })
    return () => h('main', [h(Dialog, { modelValue: open.value, title: 'Reply' }, { default: () => h('input', { ref: field }) })])
  }))
  const listed = (): string[] => shortcuts.value.map(({ group }) => group)
  await settle(2)
  expect(listed()).toEqual([])
  open.value = true
  await settle(2)
  expect(listed()).toEqual(['Reply'])
})

describe('other keyboards', () => {
  test('a letter is where the keyboard has it: Z on a German one', () => {
    page(does('mod+z', 'mod+y'))
    press('z', { ctrlKey: true, code: 'KeyY' })
    expect(ran).toEqual(['mod+z'])
  })
  test('where no such letter exists, the place of the key decides', () => {
    page(does('j', 'mod+z', 'g i'))
    press('ο', { code: 'KeyJ' })
    press('я', { ctrlKey: true, code: 'KeyZ' })
    press('п', { code: 'KeyG' })
    press('ш', { code: 'KeyI' })
    expect(ran).toEqual(['j', 'mod+z', 'g i'])
  })
  test('a sign counts by what comes out, whichever keys make it', () => {
    page(does('/', '?', '[', 'mod+/'))
    press('/', { shiftKey: true, code: 'Digit7' })
    press('?', { shiftKey: true, code: 'Minus' })
    press('[', { ctrlKey: true, altKey: true, altGraph: true, code: 'Digit8' })
    press('/', { ctrlKey: true, shiftKey: true, code: 'Digit7' })
    expect(ran).toEqual(['/', '?', '[', 'mod+/'])
  })
  test('a sign we do not know is not taken for the letter of another layout', () => {
    page(does('w', '7'))
    press(',', { code: 'KeyW' })
    press('/', { shiftKey: true, code: 'Digit7' })
    expect(ran).toEqual([])
  })
  test('nor is what AltGr writes the letter on the key', () => {
    page(does('e', 'mod+e', 'alt+e', 'mod+n' as Keys))
    press('€', { ctrlKey: true, altKey: true, altGraph: true, code: 'KeyE' })
    press('€', { altGraph: true, code: 'KeyE' })
    press('Dead', { altGraph: true, code: 'KeyN' })
    expect(ran).toEqual([])
  })
  test('the digits of a French one, with and without Shift', () => {
    page(does('1'))
    press('&', { code: 'Digit1' })
    press('1', { shiftKey: true, code: 'Digit1' })
    expect(ran).toEqual(['1', '1'])
  })
  test('on a Mac: Cmd is the main one, Ctrl is itself, and Alt writes signs of its own', () => {
    on('MacIntel')
    page(does('mod+k', 'ctrl+y', 'alt+j', 'alt+n'))
    press('k', { ctrlKey: true })
    expect(ran).toEqual([])
    press('k', { metaKey: true })
    press('y', { ctrlKey: true })
    press('∆', { altKey: true, code: 'KeyJ' })
    press('Dead', { altKey: true, code: 'KeyN' })
    // Firefox calls Option AltGraph.
    press('∆', { altKey: true, altGraph: true, code: 'KeyJ' })
    expect(ran).toEqual(['mod+k', 'ctrl+y', 'alt+j', 'alt+n', 'alt+j'])
  })
})

describe('letters and signs on their own', () => {
  test('can be turned off; the rest keeps working, and it is remembered', () => {
    page(does('j', '?', '7', 'shift+j', 'g i', 'mod+k', 'alt+n', 'arrowdown', 'f2'))
    singleKeys.value = false
    expect(localStorage.getItem('ui.single-keys')).toBe('off')
    press('j'); press('?'); press('7'); press('J', { shiftKey: true }); press('g'); press('i')
    expect(ran).toEqual([])
    press('k', { ctrlKey: true }); press('n', { altKey: true }); press('ArrowDown'); press('F2')
    expect(ran).toEqual(['mod+k', 'alt+n', 'arrowdown', 'f2'])
    expect([worksNow('g i'), worksNow('mod+k')]).toEqual([false, true])
    // A control does not promise a key that is off.
    expect([ariaKeys('j'), ariaKeys('mod+k')]).toEqual([undefined, 'Control+K'])
    singleKeys.value = true
    expect(localStorage.getItem('ui.single-keys')).toBeNull()
    press('j')
    expect(ran.at(-1)).toBe('j')
  })
})

test('the overview: groups in their order, one name one group, following what changes', async () => {
  const many = ref(false)
  const german = shallowRef(false)
  page([])
  view!.unmount()
  view = mount(defineComponent(() => {
    useShortcuts(() => (german.value ? 'Liste' : 'List'), () => does('j', ...(many.value ? ['x' as const] : [])))
    useShortcuts('Nothing', [])
    useShortcuts('List', does('x'), { listed: false })
    return () => h(defineComponent(() => { useShortcuts('List', does('k')); return () => h('p') }))
  }))
  const seen = computed(() => shortcuts.value.map(({ group, shortcuts: list }) => `${group}: ${list.map(({ label }) => label).join(' ')}`))
  expect(seen.value).toEqual(['List: j k'])
  many.value = true
  expect(seen.value).toEqual(['List: j x k'])
  german.value = true
  expect(seen.value).toEqual(['Liste: j x', 'List: k'])
})

test('a browser that keeps nothing does not take the keys away', () => {
  const { getItem, setItem } = Storage.prototype
  Storage.prototype.setItem = Storage.prototype.getItem = () => { throw new DOMException('denied', 'SecurityError') }
  try {
    page(does('j', 'mod+k'))
    singleKeys.value = false
    press('j'); press('k', { ctrlKey: true })
    expect(ran).toEqual(['mod+k'])
  } finally {
    Object.assign(Storage.prototype, { getItem, setItem })
  }
})

test('the overview leaves out what stands in a closed dialog, and keeps the keys that open one', async () => {
  const open = ref(false)
  const List = defineComponent(() => { useShortcuts('Rows', does('j')); return () => h('ul') })
  const Palette = defineComponent(() => {
    useShortcuts('Palette', does('mod+k'))
    return () => h(Dialog, { modelValue: open.value, title: 'Find' }, { default: () => h(List) })
  })
  page([], () => h(Palette))
  await settle(2)
  const seen = (): string[] => shortcuts.value.map(({ group }) => group)
  expect(seen()).toEqual(['Palette'])
  open.value = true
  await settle(2)
  expect(seen()).toEqual(['Palette', 'Rows'])
  open.value = false
  await settle(2)
  expect(seen()).toEqual(['Palette'])
})

test('a part that is inert does not answer: nobody sees what it would do', async () => {
  const away = ref(false)
  const Rows = defineComponent(() => { useShortcuts('Rows', does('j')); return () => h('ul') })
  page([], () => h('section', { inert: away.value || undefined }, [h(Rows)]))
  await press('j')
  expect(ran).toEqual(['j'])
  away.value = true
  await settle(2)
  await press('j')
  expect(ran).toEqual(['j'])
})

test('keys as a person and as a screen reader get them', () => {
  const t = (key: string): string => ({ 'ui.keyCtrl': 'Strg', 'ui.keyShift': 'Umschalt', 'ui.keyDelete': 'Entf' })[key] ?? key
  expect(['mod', 'ctrl', 'shift', 'alt', 'z', 'delete', '?', 'f2'].map((key) => keyName(key, t))).toEqual(['Strg', 'Strg', 'Umschalt', 'Alt', 'Z', 'Entf', '?', 'F2'])
  expect([ariaKeys('mod+shift+z'), ariaKeys('arrowup'), ariaKeys('?'), ariaKeys('g i'), ariaKeys('mod++')]).toEqual(['Control+Shift+Z', 'ArrowUp', '?', undefined, 'Control+Plus'])
  on('MacIntel')
  expect(['mod', 'ctrl', 'alt'].map((key) => keyName(key, t))).toEqual(['Cmd', 'Ctrl', 'Option'])
  expect(ariaKeys('mod+k')).toBe('Meta+K')
})

test('what cannot work does not compile', () => {
  const run = (): void => undefined
  const wrong: Shortcut[] = [
    // @ts-expect-error a letter in a field is a letter
    { keys: 'j', label: 'Next', run, inFields: true },
    // @ts-expect-error the browser closes the tab
    { keys: 'mod+w', label: 'Close', run },
    // @ts-expect-error the browser ends, or on a Mac the session does
    { keys: 'mod+shift+q', label: 'Quit', run },
    // @ts-expect-error the notation is one: small letters, plus signs
    { keys: 'Ctrl-K', label: 'Search', run },
    // @ts-expect-error a sign is named by what comes out, not by how it is made
    { keys: 'shift+/', label: 'Keys', run },
  ]
  expect(wrong.length).toBe(5)
})
