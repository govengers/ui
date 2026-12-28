// MarkdownEditor mounted (D69): file drops, uploads in flight, mention answers and the format keys.
import { afterEach, describe, expect, test } from 'bun:test'
import { createApp, defineComponent, h, ref, type Component } from 'vue'
import { createI18n, useI18n } from 'vue-i18n'
import { uploads, type FileItem } from '../../../demo/src/fake/api'
import { key, mount, settle, type Mounted } from '../../../scripts/test/mount'
import { TestResizeObserver } from '../../../scripts/test/resize'
import { messages } from '../../messages'
import MarkdownEditor, { type MentionOption } from './MarkdownEditor.vue'
import MarkdownView, { type MarkdownPicture } from './MarkdownView.vue'

let editor: Mounted | undefined
afterEach(() => {
  editor?.unmount()
  editor = undefined
})

const text = ref('')
const uploading: number[] = []
function mountEditor(mentions?: (query: string) => Promise<MentionOption[]>): Mounted {
  text.value = 'draft'
  uploading.length = 0
  editor = mount(MarkdownEditor, () => ({
    name: 'comment', modelValue: text.value, 'onUpdate:modelValue': (value: string) => (text.value = value),
    upload: uploads.uploadFile, imageUrl: (file: FileItem) => file.url ?? '', mentions,
    onUploading: (pending: number) => uploading.push(pending),
  }))
  return editor
}

const area = (root: HTMLElement): HTMLTextAreaElement => root.querySelector('textarea') as HTMLTextAreaElement

/** A drop of files, as the browser sends it (jsdom has no DataTransfer). */
function drop(target: Element, files: File[]): Event {
  const event = new Event('drop', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files } })
  target.dispatchEvent(event)
  return event
}

describe('MarkdownEditor file drop', () => {
  test('a dropped file of a type it does not take is refused and never left to the browser', async () => {
    const { root } = mountEditor()
    await settle(1)
    const event = drop(area(root), [new File(['x'], 'anim.gif', { type: 'image/gif' }), new File(['x'], 'doc.pdf', { type: 'application/pdf' })])
    await settle(1)
    expect(event.defaultPrevented).toBe(true)
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Cannot attach anim.gif. Choose a PNG or JPEG image.')
    expect(text.value).toBe('draft')
  })

  test('an accepted image is uploaded and the page hears the uploads in flight', async () => {
    const { root } = mountEditor()
    await settle(1)
    const event = drop(area(root), [new File(['png'], 'shot.png', { type: 'image/png' })])
    expect(event.defaultPrevented).toBe(true)
    expect(uploading).toEqual([1])
    await settle(1)
    expect(root.querySelector('.ui-markdown-editor__picture')?.textContent).toContain('shot.png')
    // Nothing of it stands in the text before it is there, and it stands where it was put in.
    expect(text.value).toBe('draft')
    area(root).value = 'a draft'
    area(root).dispatchEvent(new Event('input', { bubbles: true }))
    await settle(30)
    expect(uploading.at(-1)).toBe(0)
    expect(text.value).toMatch(/^a draft\n\n!\[shot\.png\]\(\S+\)$/)
    expect(root.querySelector('.ui-markdown-editor__picture')).toBeNull()
  })
})

describe('MarkdownEditor mentions', () => {
  test('a rejecting provider closes the suggestions', async () => {
    let fail = false
    const { root } = mountEditor(async () => {
      if (fail) throw new Error('offline')
      return [{ value: 'ada', label: 'Ada' }]
    })
    const textarea = area(root)
    textarea.focus()
    textarea.value = 'hi @a'
    textarea.setSelectionRange(5, 5)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect(root.querySelectorAll('[role="option"]').length).toBe(1)
    fail = true
    textarea.value = 'hi @ad'
    textarea.setSelectionRange(6, 6)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    expect(root.querySelectorAll('[role="option"]').length).toBe(0)
  })

  test('the arrows move through the suggestions and wrap; Home stays the caret\'s', async () => {
    const { root } = mountEditor(async () => [{ value: 'ada', label: 'Ada' }, { value: 'alan', label: 'Alan' }])
    const textarea = area(root)
    textarea.focus()
    textarea.value = 'hi @a'
    textarea.setSelectionRange(5, 5)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(1)
    const active = (): string | null | undefined => root.querySelector('[role="option"][aria-selected="true"]')?.textContent
    expect(active()).toBe('Ada')
    expect(key(textarea, 'ArrowUp').defaultPrevented).toBe(true)
    await settle(1)
    expect(active()).toBe('Alan')
    key(textarea, 'ArrowDown')
    await settle(1)
    expect(active()).toBe('Ada')
    expect(key(textarea, 'Home').defaultPrevented).toBe(false)
  })

  test('an answer that arrives after the blur does not reopen the suggestions', async () => {
    let answer: (options: MentionOption[]) => void = () => undefined
    const { root } = mountEditor(() => new Promise((resolve) => (answer = resolve)))
    const textarea = area(root)
    textarea.focus()
    textarea.value = '@a'
    textarea.setSelectionRange(2, 2)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
    textarea.blur()
    answer([{ value: 'ada', label: 'Ada' }])
    await settle(1)
    expect(root.querySelectorAll('[role="option"]').length).toBe(0)
  })
})

describe('MarkdownEditor format keys', () => {
  /** Selects all of the textarea and presses `name` with the modifiers. */
  function press(root: HTMLElement, name: string, init: KeyboardEventInit): KeyboardEvent {
    const textarea = area(root)
    textarea.focus()
    textarea.setSelectionRange(0, textarea.value.length)
    return key(textarea, name, init)
  }

  test('bold and italic name their keys in the label and in aria-keyshortcuts', async () => {
    const { root } = mountEditor()
    await settle(1)
    expect(root.querySelector('button[aria-label="Bold (Ctrl+B)"]')?.getAttribute('aria-keyshortcuts')).toBe('Control+B Meta+B')
    expect(root.querySelector('button[aria-label="Italic (Ctrl+I)"]')?.getAttribute('aria-keyshortcuts')).toBe('Control+I Meta+I')
    expect(root.querySelector('button[aria-label="Heading"]')?.hasAttribute('aria-keyshortcuts')).toBe(false)
  })

  test('the key is named in the locale (Strg in German) and by the command sign on Apple platforms', async () => {
    const German = defineComponent({
      setup() {
        useI18n().locale.value = 'de'
        return () => h(MarkdownEditor, { name: 'comment', modelValue: '' })
      },
    })
    const german = mount(German)
    await settle(1)
    expect(german.root.querySelector('button[aria-label="Fett (Strg+B)"]')).not.toBeNull()
    german.unmount()
    Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0)' })
    try {
      const { root } = mount(MarkdownEditor, () => ({ name: 'comment', modelValue: '' }))
      await settle(1)
      expect(root.querySelector('button[aria-label="Bold (⌘B)"]')?.getAttribute('aria-keyshortcuts')).toBe('Control+B Meta+B')
    } finally {
      delete (navigator as unknown as Record<string, unknown>)['userAgent']
    }
  })

  test('Ctrl+B and Cmd+I wrap the selection, also under Caps Lock', async () => {
    const { root } = mountEditor()
    await settle(1)
    expect(press(root, 'b', { ctrlKey: true }).defaultPrevented).toBe(true)
    await settle(1)
    expect(text.value).toBe('**draft**')
    press(root, 'i', { metaKey: true })
    await settle(1)
    expect(text.value).toBe('_**draft**_')
    press(root, 'B', { ctrlKey: true })
    await settle(1)
    expect(text.value).toBe('_draft_')
  })

  test('Shift, Alt or no modifier leave the text alone', async () => {
    const { root } = mountEditor()
    await settle(1)
    for (const init of [{ ctrlKey: true, shiftKey: true }, { metaKey: true, altKey: true }, {}]) {
      expect(press(root, 'b', init).defaultPrevented).toBe(false)
    }
    await settle(1)
    expect(text.value).toBe('draft')
  })
})

describe('MarkdownEditor by keyboard', () => {
  test('the tools are one stop: Alt+F10 goes there, the arrows walk, Escape comes back', async () => {
    const { root } = mountEditor()
    await settle(1)
    const tools = [...root.querySelectorAll<HTMLElement>('[role="toolbar"] button')]
    expect(tools.filter((tool) => tool.tabIndex === 0)).toHaveLength(1)
    area(root).focus()
    key(area(root), 'F10', { altKey: true })
    expect(document.activeElement).toBe(tools[0]!)
    key(tools[0]!, 'ArrowLeft')
    expect(document.activeElement).toBe(tools.at(-1)!)
    await settle(1)
    expect(tools.at(-1)!.tabIndex).toBe(0)
    key(tools.at(-1)!, 'Escape')
    expect(document.activeElement).toBe(area(root))
  })

  test('Ctrl+Enter sends, Enter goes on with a list, Tab outside a list leaves', async () => {
    let sent = 0
    const value = ref('- one')
    const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), onSubmit: () => (sent += 1) }))
    const field = area(root)
    field.focus()
    field.setSelectionRange(5, 5)
    expect(key(field, 'Enter').defaultPrevented).toBe(true)
    expect(value.value).toBe('- one\n- ')
    expect(key(field, 'Tab').defaultPrevented).toBe(true)
    expect(value.value).toBe('- one\n  - ')
    expect(key(field, 'Tab').defaultPrevented).toBe(false)
    key(field, 'Enter', { ctrlKey: true })
    expect(sent).toBe(1)
  })
})

test('a task is ticked in the preview and written into the text', async () => {
  const value = ref('- [ ] one\n- [ ] two')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', size: 'sm', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next) }))
  root.querySelector<HTMLElement>('button[aria-label="Preview"]')!.click()
  await settle(1)
  const boxes = () => [...root.querySelectorAll<HTMLInputElement>('.ui-markdown input')]
  expect(boxes().map((box) => box.getAttribute('aria-label'))).toEqual(['one', 'two'])
  boxes()[1]!.click()
  await settle(1)
  expect(value.value).toBe('- [ ] one\n- [x] two')
  expect(boxes().map((box) => box.checked)).toEqual([false, true])
})

test('a comment box without uploads stands in an app without livewire, and a function can send its pictures', async () => {
  const root = document.body.appendChild(document.createElement('div'))
  const value = ref('')
  const app = createApp({ render: () => h(MarkdownEditor as Component, { name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: async (file: File) => `/files/${file.name}` }) })
  app.use(createI18n({ legacy: false, locale: 'en', messages })).mount(root)
  drop(area(root), [new File(['x'], 'sill.png', { type: 'image/png' })])
  await settle(6)
  expect(value.value).toBe('![sill.png](/files/sill.png)')
  drop(area(root), [new File(['x'], 'plan.dwg', { type: 'image/vnd.dwg' })])
  await settle(1)
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('plan.dwg')
  // Typing on does not take it away: the text goes out without the file, and somebody has to know.
  area(root).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('plan.dwg')
  root.querySelector<HTMLElement>('[role="alert"] button')!.click()
  await settle(1)
  expect(root.querySelector('[role="alert"]')?.textContent).toBe('')
  app.unmount()
  root.remove()
})

test('quote puts what somebody wrote under the text, the caret below it', async () => {
  const value = ref('Hello')
  let exposed: { quote: (said: string) => Promise<void> } | undefined
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), ref: (instance: unknown) => { exposed = instance as typeof exposed } }))
  await exposed!.quote('Two are scratched.\n\n- one\n')
  await settle(1)
  expect(value.value).toBe('Hello\n\n> Two are scratched.\n>\n> - one\n\n')
  expect([document.activeElement === area(root), area(root).selectionStart]).toEqual([true, value.value.length])
})

test('the pictures of a text are buttons where somebody opens them, not those in a link', async () => {
  const asked: [string, MarkdownPicture[]][] = []
  const { root } = mount(MarkdownView, () => ({ source: '![The sill](/a.png)\n\n[![Logo](/b.png)](/home)\n\n![](/c.png)', enlarge: true, onPicture: (id: string, all: MarkdownPicture[]) => asked.push([id, all]) }))
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button:has(img)')]
  expect(buttons.map((button) => [button.type, button.getAttribute('aria-label')])).toEqual([['button', 'Open the picture: The sill'], ['button', 'Open the picture']])
  buttons[1]!.click()
  buttons[0]!.click()
  expect(asked.map(([id]) => id)).toEqual([buttons[1]!.dataset['lightbox']!, buttons[0]!.dataset['lightbox']!])
  expect(asked[0]![1].map(({ name, alt }) => [name, alt])).toEqual([['The sill', 'The sill'], ['c.png', '']])
  const quiet = mount(MarkdownView, () => ({ source: '![The sill](/a.png)' }))
  expect(quiet.root.querySelector('button')).toBeNull()
})

test('several pictures stand behind each other where they were put in, in a text the page keeps', async () => {
  const value = ref('first\n\nsecond part of it')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: async (file: File) => { await new Promise((resolve) => setTimeout(resolve, 5)); return `/${file.name}` } }))
  area(root).setSelectionRange(5, 5)
  drop(area(root), ['a.png', 'b.png', 'c.png'].map((name) => new File(['x'], name, { type: 'image/png' })))
  await new Promise((resolve) => setTimeout(resolve, 80))
  await settle(2)
  expect(value.value.replace(/\n+/g, '|')).toBe('first|![a.png](/a.png)|![b.png](/b.png)|![c.png](/c.png)|second part of it')
})

test('a picture that was lost on the way stays named while somebody types, and Retry sends it again', async () => {
  let fails = true
  const value = ref('')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: async (file: File) => { if (fails) throw new Error('offline'); return `/${file.name}` } }))
  drop(area(root), [new File(['x'], 'sill.png', { type: 'image/png' })])
  await settle(4)
  area(root).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(1)
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('Could not upload sill.png.')
  fails = false
  ;[...root.querySelectorAll<HTMLElement>('[role="alert"] button')].find((button) => button.textContent?.trim() === 'Retry')!.click()
  await settle(6)
  expect([value.value, root.querySelector('[role="alert"]')?.textContent]).toEqual(['![sill.png](/sill.png)', ''])
})

test('a slow list of people never offers who does not fit; Ctrl with Enter sends past an open one', async () => {
  let sent = 0
  const people = [{ value: 'leila', label: 'Leila Farhat' }, { value: 'tom', label: 'Tom Wessels' }]
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', onSubmit: () => (sent += 1), mentions: async (query: string) => { await new Promise((resolve) => setTimeout(resolve, query === '' ? 0 : 60)); return people.filter(({ value }) => value.includes(query)) } }))
  const field = area(root)
  field.focus()
  const write = async (text: string): Promise<void> => { field.value = text; field.setSelectionRange(text.length, text.length); field.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((resolve) => setTimeout(resolve, 5)); await settle(2) }
  await write('@')
  expect(root.querySelectorAll('[role="option"]')).toHaveLength(2)
  key(field, 'Enter', { ctrlKey: true })
  await settle(1)
  expect([sent, field.value, root.querySelectorAll('[role="option"]').length]).toEqual([1, '@', 0])
  await write('@')
  await write('@tom')
  key(field, 'Enter')
  await settle(2)
  expect(field.value).toBe('@tom ')
})

test('a tick that the server writes later leaves the focus on its box', async () => {
  const source = ref('Do:\n\n- [ ] one\n- [ ] two')
  const { root } = mount(MarkdownView, () => ({ source: source.value, editable: true }))
  const boxes = () => [...root.querySelectorAll<HTMLInputElement>('input')]
  boxes()[1]!.focus()
  boxes()[1]!.click()
  await new Promise((resolve) => setTimeout(resolve, 30))
  source.value = 'Do:\n\n- [ ] one\n- [x] two'
  await settle(2)
  expect([boxes().indexOf(document.activeElement as HTMLInputElement), boxes()[1]!.checked]).toEqual([1, true])
})

test('a picture that was meant for one text never appears in another, and is said to be missing', async () => {
  const value = ref('Order 117')
  let arrive = (_: string): void => undefined
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: () => new Promise<string>((resolve) => { arrive = resolve }) }))
  drop(area(root), [new File(['x'], '117.png', { type: 'image/png' })])
  await settle(2)
  value.value = 'Order 118'
  await settle(2)
  arrive('/117.png')
  await settle(4)
  expect([value.value, root.querySelector('.ui-markdown-editor__picture')]).toEqual(['Order 118', null])
  expect(root.querySelector('[role="alert"]')?.textContent).toContain('117.png')
})

test('a text that was sent takes the open list of people with it', async () => {
  const value = ref('')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), mentions: () => [{ value: 'tom', label: 'Tom Wessels' }] }))
  const field = area(root)
  field.focus()
  field.value = '@t'
  field.setSelectionRange(2, 2)
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
  expect(root.querySelectorAll('[role="option"]')).toHaveLength(1)
  value.value = ''
  await settle(2)
  expect(root.querySelectorAll('[role="option"]')).toHaveLength(0)
})

test('an address over the address of a new link is that address', async () => {
  const value = ref('[Invoice](https://)')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next) }))
  const field = area(root)
  const paste = (from: number, to: number): boolean => {
    field.setSelectionRange(from, to)
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { getData: (type: string) => (type === 'text/plain' ? 'https://office.example/docs' : ''), files: [] } })
    field.dispatchEvent(event)
    return event.defaultPrevented
  }
  // Left to the browser, which puts it in as it is.
  expect(paste(10, 18)).toBe(false)
  expect(paste(1, 8)).toBe(true)
})

test('Escape in the tools of a small box leaves its preview for the text', async () => {
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: 'text', size: 'sm' }))
  const eye = [...root.querySelectorAll<HTMLElement>('[role="toolbar"] button')].at(-1)!
  eye.click()
  await settle(2)
  key(eye, 'Escape')
  await settle(2)
  expect([root.querySelector('.ui-markdown-editor__preview'), document.activeElement]).toEqual([null, area(root)])
})

test('a text that is drawn anew gives the focus back to the same thing, not to the same place', async () => {
  const source = ref('- [ ] Review\n- [ ] Send')
  const { root } = mount(MarkdownView, () => ({ source: source.value, editable: true }))
  await settle(2)
  const focused = (): string | null | undefined => document.activeElement?.getAttribute('aria-label')
  ;[...root.querySelectorAll('input')].at(-1)!.focus()
  source.value = '- [ ] Print\n- [ ] Review\n- [ ] Send'
  await settle(2)
  expect(focused()).toBe('Send')
  source.value = '- [ ] Print\n- [ ] Review'
  await settle(2)
  expect(document.activeElement).toBe(root.querySelector('.ui-markdown'))
})

test('a task is called by its own words, not by those of the tasks in it', async () => {
  const { root } = mount(MarkdownView, () => ({ source: '- [ ] Check\n  - [ ] Receipt\n  - [ ] Tax' }))
  await settle(2)
  expect([...root.querySelectorAll('input')].map((box) => box.getAttribute('aria-label'))).toEqual(['Check', 'Receipt', 'Tax'])
})

test('a text that comes back after another one is not the one that was written: no picture goes into it', async () => {
  const value = ref('')
  const arrive: ((url: string) => void)[] = []
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: () => new Promise<string>((resolve) => arrive.push(resolve)) }))
  area(root).value = 'Order 117'
  area(root).dispatchEvent(new Event('input', { bubbles: true }))
  await settle(2)
  value.value = 'Order 118'
  await settle(2)
  drop(area(root), [new File(['x'], '118.png', { type: 'image/png' })])
  await settle(2)
  value.value = 'Order 117'
  await settle(2)
  arrive[0]!('/118.png')
  await settle(4)
  expect([value.value, root.querySelector('[role="alert"] p')?.textContent]).toEqual(['Order 117', 'Could not upload 118.png.'])
})

test('a page that hands the text back late keeps the pictures that are on their way', async () => {
  const value = ref('')
  let arrive = (_: string): void => undefined
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => { setTimeout(() => { value.value = next }, 20) }, upload: () => new Promise<string>((resolve) => { arrive = resolve }) }))
  drop(area(root), [new File(['x'], 'sill.png', { type: 'image/png' })])
  for (const typed of ['a', 'ab', 'abc']) {
    area(root).value = typed
    area(root).dispatchEvent(new Event('input', { bubbles: true }))
  }
  await new Promise((resolve) => setTimeout(resolve, 60))
  await settle(2)
  expect([value.value, root.querySelectorAll('.ui-markdown-editor__picture').length]).toEqual(['abc', 1])
  arrive('/sill.png')
  await new Promise((resolve) => setTimeout(resolve, 60))
  await settle(2)
  expect(value.value).toContain('![sill.png](/sill.png)')
})

test('Retry puts a picture where it was meant to stand, and not to the caret', async () => {
  let fails = true
  const value = ref('The sill.\n\nThe frame.')
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: value.value, 'onUpdate:modelValue': (next: string) => (value.value = next), upload: async (file: File) => { if (fails && file.name === 'sill.png') throw new Error('offline'); return `/${file.name}` } }))
  area(root).setSelectionRange(9, 9)
  drop(area(root), [new File(['x'], 'sill.png', { type: 'image/png' }), new File(['x'], 'near.png', { type: 'image/png' })])
  await settle(6)
  for (const typed of [`Two pictures. ${value.value}`, `Two pictures. ${value.value} It is sound.`]) {
    area(root).value = typed
    area(root).dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
  }
  fails = false
  ;[...root.querySelectorAll<HTMLElement>('[role="alert"] button')].find((button) => button.textContent?.trim() === 'Retry')!.click()
  await settle(6)
  expect(value.value).toBe('Two pictures. The sill.\n\n![sill.png](/sill.png)\n\n![near.png](/near.png)\n\nThe frame. It is sound.')
})

test('an editor that goes away sends no further picture, and nobody waits for one', async () => {
  const sent: string[] = []
  const pending: number[] = []
  const { root, unmount } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: '', onUploading: (count: number) => pending.push(count), upload: (file: File, { signal }: { signal: AbortSignal }) => { sent.push(file.name); return new Promise<string>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))) } }))
  drop(area(root), ['a.png', 'b.png'].map((name) => new File(['x'], name, { type: 'image/png' })))
  await settle(2)
  unmount()
  await settle(4)
  expect([sent, pending.at(-1)]).toEqual([['a.png'], 0])
})

test('a key that is held down sends once', async () => {
  let sent = 0
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: 'text', onSubmit: () => (sent += 1) }))
  key(area(root), 'Enter', { ctrlKey: true })
  const held = key(area(root), 'Enter', { ctrlKey: true, repeat: true })
  expect([sent, held.defaultPrevented]).toEqual([1, true])
})

test('an answer that comes late leaves the person who was chosen in the meantime', async () => {
  const people = [{ value: 'tom', label: 'Tom Wessels' }, { value: 'marit', label: 'Marit Haugen' }]
  let answer: (() => void) | undefined
  const { root } = mount(MarkdownEditor, () => ({ name: 'c', modelValue: '', mentions: (query: string) => (query === '' ? people : new Promise<MentionOption[]>((resolve) => { answer = () => resolve([{ value: 'mia', label: 'Mia Tamm' }, ...people]) })) }))
  const field = area(root)
  field.focus()
  for (const typed of ['@', '@m']) {
    field.value = typed
    field.setSelectionRange(typed.length, typed.length)
    field.dispatchEvent(new Event('input', { bubbles: true }))
    await settle(2)
  }
  key(field, 'ArrowDown')
  await settle(1)
  const chosen = (): string | null | undefined => root.querySelector('[role="option"][aria-selected="true"]')?.textContent
  expect(chosen()).toBe('Marit Haugen')
  answer!()
  await settle(2)
  expect(chosen()).toBe('Marit Haugen')
})

test('the tools of a reply are as many as stand beside the button that sends, the others are in the menu', async () => {
  const button = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!
  const client = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
  let room = 0
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 44 })
  Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get: () => room })
  try {
    const { root } = mount(MarkdownEditor, () => ({ name: 'c', size: 'sm', modelValue: '' }))
    const names = (): (string | null)[] => [...root.querySelectorAll('[role="toolbar"] button:not([role="menu"] *)')].map((each) => each.getAttribute('aria-label'))
    for (const [width, expected] of [[300, 6], [150, 3], [90, 2], [300, 6]] as const) {
      room = width
      TestResizeObserver.last!.report()
      await settle(2)
      expect([names().length, names().at(-2), names().at(-1)]).toEqual([expected, 'More formatting', 'Preview'])
    }
  } finally {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', button)
    Object.defineProperty(Element.prototype, 'clientWidth', client)
  }
})

test('the button that copies keeps the focus while the text behind it grows', async () => {
  const source = ref('1. Stop it:\n   ```bash\n   systemctl stop import\n   ```\n2. Then')
  const { root } = mount(MarkdownView, () => ({ source: source.value, streaming: true }))
  await settle(3)
  root.querySelector<HTMLElement>('.ui-markdown__copy button')!.focus()
  expect(document.activeElement?.closest('.ui-markdown__copy')).not.toBeNull()
  source.value += ' start it again'
  await settle(3)
  expect(document.activeElement?.closest('.ui-markdown__copy')).not.toBeNull()
  expect(document.activeElement?.isConnected).toBe(true)
})
