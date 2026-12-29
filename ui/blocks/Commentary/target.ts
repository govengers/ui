// What the pointer is on, in words an agent finds again in the code: its page, its role and name, the
// call it makes, the pieces it is made of and, with the dev server, the files of its components. Never
// what stands in a field. Nothing here asks with `instanceof`: an application in a frame has classes of its own.
import type { Target } from './types'

const answers = [
  'a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', 'summary', 'label', '[contenteditable]:not([contenteditable="false"])', '[tabindex]:not([tabindex="-1"])', '[data-action]',
  ...['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'combobox', 'textbox', 'slider', 'spinbutton', 'gridcell', 'treeitem'].map((role) => `[role="${role}"]`),
].join(', ')

const roles: Record<string, string> = {
  a: 'link', button: 'button', select: 'combobox', textarea: 'textbox', summary: 'button', img: 'image', svg: 'image', h1: 'heading', h2: 'heading', h3: 'heading', h4: 'heading', h5: 'heading', h6: 'heading',
  nav: 'navigation', main: 'main', dialog: 'dialog', table: 'table', tr: 'row', td: 'cell', th: 'column header', ul: 'list', ol: 'list', li: 'list item', form: 'form', header: 'header', footer: 'footer',
  aside: 'aside', section: 'section', article: 'article', fieldset: 'group', p: 'text', span: 'text', label: 'label', dt: 'term', dd: 'text', time: 'time', canvas: 'canvas', video: 'video', iframe: 'frame',
}
const inputs: Record<string, string> = { checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'number field', search: 'search field', button: 'button', submit: 'button', reset: 'button', image: 'button', date: 'date field', file: 'file field' }
const fields = new Set(['input', 'textarea', 'select'])
const silent = new Set(['style', 'script', 'noscript', 'template', 'svg'])
const parts = 'dialog, [role="dialog"], [role="alertdialog"], section, article, form, fieldset, table, nav, aside, header, footer, [role="region"], [role="group"], [role="tabpanel"], [role="menu"], [role="listbox"]'

/** A text that somebody writes in the page itself. What stands in it is theirs, as in a field. */
const written = '[contenteditable]:not([contenteditable="false"])'
export const editorOf = (element: Element): Element | null => element.closest(written)

/** What takes the press: the control around what the pointer is on. */
export const controlOf = (element: Element): Element | null => element.closest(answers)

export function roleOf(element: Element): string {
  const said = element.getAttribute('role')?.trim().split(/\s+/)[0]
  const tag = element.localName
  return said || (tag === 'input' ? (inputs[(element.getAttribute('type') ?? 'text').toLowerCase()] ?? 'text field') : (roles[tag] ?? tag))
}

/** What it is called, as a screen reader says it, near enough: a label, a title, or the words in it. */
export function nameOf(element: Element): string {
  const said = element.getAttribute('aria-label')?.trim() || namedBy(element)
  if (said) return cut(said)
  const labels = (element as HTMLInputElement).labels
  if (labels?.length) return cut([...labels].map(wordsIn).join(' '))
  const more = element.getAttribute('alt')?.trim() || element.getAttribute('title')?.trim()
  if (more) return cut(more)
  // What stands in a field is nobody's business.
  if (fields.has(element.localName)) return cut(element.getAttribute('placeholder') ?? element.getAttribute('name') ?? '')
  if (editorOf(element)) return ''
  if (element.matches(parts)) return cut(headingOf(element))
  const words = wordsIn(element)
  // The words of half a page are no name.
  return element.matches(answers) || words.length <= 120 ? cut(words) : ''
}

function namedBy(element: Element): string {
  const ids = element.getAttribute('aria-labelledby')?.trim()
  return ids ? ids.split(/\s+/).map((id) => element.ownerDocument.getElementById(id)).map((label) => (label ? wordsIn(label) : '')).join(' ').trim() : ''
}

function headingOf(part: Element): string {
  const heading = part.querySelector(part.localName === 'table' ? 'caption' : part.localName === 'fieldset' ? 'legend' : 'h1, h2, h3, h4, h5, h6')
  return heading ? wordsIn(heading) : ''
}

/** The words a reader gets, a space between the parts, without what is hidden from a screen reader, and without what somebody typed. */
export function wordsIn(node: Node): string {
  const read = (each: Node): string => {
    if (each.nodeType === 3) return each.textContent ?? ''
    if (each.nodeType !== 1) return ''
    const element = each as Element
    if (silent.has(element.localName) || fields.has(element.localName) || element.getAttribute('aria-hidden') === 'true' || element.hasAttribute('hidden') || element.matches(written)) return ''
    return [...element.childNodes].map((child) => (child.nodeType === 1 ? ` ${read(child)} ` : read(child))).join('')
  }
  return read(node).replace(/\s+/g, ' ').trim()
}

const cut = (text: string, to = 100): string => { const clean = text.replace(/\s+/g, ' ').trim(); return clean.length > to ? `${clean.slice(0, to - 3)}...` : clean }

/** `Header > nav > button:nth-of-type(2)`, from the next thing with a name that stays. */
function pathOf(element: Element): string {
  const steps: string[] = []
  for (let at: Element | null = element; at && at.localName !== 'body' && at.localName !== 'html' && steps.length < 7; at = at.parentElement) {
    const id = at.id && !/^v-|\d/.test(at.id) ? `#${at.id}` : ''
    const name = ['data-page', 'data-action', 'name'].map((key) => [key, at!.getAttribute(key)] as const).find(([, value]) => value)
    const own = id || (name ? `${at.localName}[${name[0]}="${name[1]}"]` : '')
    const same = at.parentElement ? [...at.parentElement.children].filter((each) => each.localName === at!.localName) : []
    const kind = [...at.classList].find((each) => each.startsWith('ui-'))
    steps.unshift(own || `${at.localName}${kind ? `.${kind}` : ''}${same.length > 1 ? `:nth-of-type(${same.indexOf(at) + 1})` : ''}`)
    if (own && !own.includes('data-action')) break
  }
  return steps.join(' > ')
}

interface Component { type: { __file?: string }; parent: Component | null }

/** Vue writes the component onto each element while it develops, and the dev server its file onto the component. */
function sourcesOf(element: Element): string[] {
  let from: Element | null = element
  while (from && !('__vueParentComponent' in from)) from = from.parentElement
  const files: string[] = []
  for (let at = (from as { __vueParentComponent?: Component } | null)?.__vueParentComponent ?? null; at && files.length < 8; at = at.parent) {
    const file = at.type.__file
    if (file && !files.includes(file)) files.push(file)
  }
  return files
}

/** `at`: where the frame it stands in lies in the window. */
export function describe(element: Element, at = { x: 0, y: 0, scale: 1 }): Target {
  const control = controlOf(element)
  // A label is part of its field; what lies in a button is the button.
  const about = editorOf(element) ?? (control?.localName === 'label' ? ((control as HTMLLabelElement).control ?? control) : (control ?? element))
  const { left, top, width, height } = about.getBoundingClientRect()
  const page = element.closest('[data-page]')?.getAttribute('data-page')
  const action = element.closest('[data-action]')?.getAttribute('data-action')
  const field = about.getAttribute('name')
  const around = about.parentElement?.closest(parts)
  const within = around ? nameOf(around) || headingAbove(around) : ''
  const name = nameOf(about)
  // A heading names the part it stands in: once is enough.
  const other = within !== name
  const text = about === element || editorOf(element) ? '' : cut(wordsIn(element), 60)
  const pieces = piecesOf(about)
  const sources = sourcesOf(about)
  return {
    ...(page ? { page } : {}), ...(within && other ? { within } : {}), role: roleOf(about), name, ...(text && text !== name ? { text } : {}), ...(action ? { action } : {}), ...(field ? { field } : {}),
    path: pathOf(about), ...(pieces.length ? { pieces } : {}), ...(sources.length ? { sources } : {}),
    box: [at.x + left * at.scale, at.y + top * at.scale, width * at.scale, height * at.scale].map(Math.round) as Target['box'],
  }
}

function headingAbove(part: Element): string {
  for (let at = part.parentElement?.closest(parts); at; at = at.parentElement?.closest(parts)) {
    const name = nameOf(at)
    if (name) return name
  }
  return ''
}

function piecesOf(element: Element): string[] {
  const found: string[] = []
  for (let at: Element | null = element; at && found.length < 4; at = at.parentElement) {
    // `ui-button`, not its parts `ui-button__label`.
    for (const each of at.classList) if (/^ui-[a-z]+(-[a-z]+)*$/.test(each) && !each.startsWith('ui-visually') && !found.includes(each)) found.push(each)
  }
  return found.slice(0, 4)
}
