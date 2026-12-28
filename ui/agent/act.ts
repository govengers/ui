// act: does on the page what a step asks for, the way a press or typing would, and says when it could
// not. A step that did nothing must never count as done: the person watching has only the agent's word.
import { nextTick } from 'vue'
import type { Refusal } from './refusal'

type Texted = HTMLInputElement | HTMLTextAreaElement
/** A button that opens a list of values, as ValuePicker is one. */
const picker = 'button[name][aria-haspopup][aria-expanded]'
const controls = 'input:not([type="hidden"]), select, textarea, button, a[href], [role="switch"], [role="checkbox"], [contenteditable]:not([contenteditable="false"])'

/** The control a step is about: itself, the control of a label, the field in a wrapper. */
export function controlOf(element: HTMLElement): HTMLElement {
  if (element.matches(controls)) return element
  return element.closest<HTMLElement>('a[href], button') ?? element.closest('label')?.control ?? element.querySelector<HTMLElement>(controls) ?? element
}

const short = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').replace(/ \*$/, '').trim()

/** The words of a label without what stands in it: the options of a list, a star for "required". */
function wordsOf(label: Element | undefined): string {
  const copy = label?.cloneNode(true) as Element | undefined
  copy?.querySelectorAll('select, textarea, [aria-hidden="true"]').forEach(part => part.remove())
  return short(copy?.textContent)
}

/** What a person calls it: its label, its words, its placeholder. */
export function nameOf(element: HTMLElement): string {
  const labelled = element.getAttribute('aria-labelledby')?.split(' ').map(id => document.getElementById(id)?.textContent).join(' ')
  const label = wordsOf((element as HTMLInputElement).labels?.[0])
  const words = element.matches('input, select, textarea') ? '' : element.textContent
  return [element.getAttribute('aria-label'), labelled, label, words, element.getAttribute('placeholder'), element.getAttribute('name')].map(short).find(Boolean) ?? ''
}

export function isSubmit(control: HTMLElement): control is HTMLButtonElement | HTMLInputElement {
  return (control instanceof HTMLButtonElement && control.type === 'submit') || (control instanceof HTMLInputElement && ['submit', 'image'].includes(control.type))
}

/** What stands in the way of a press or of typing right now; it may pass by itself, a rule that is not met yet. */
export function blocked(element: HTMLElement, typing: boolean): Refusal | undefined {
  const control = controlOf(element)
  const name = nameOf(control)
  if (control.matches(':disabled') || control.getAttribute('aria-disabled') === 'true') return { why: 'disabled', name }
  if (!typing) return undefined
  if ((control as HTMLInputElement).readOnly) return { why: 'readOnly', name }
  // The browser lets nobody but the person choose a file.
  if (!control.matches(`${picker}, input:not([type="file"], [type="submit"], [type="button"], [type="image"], [type="reset"]), select, textarea, [role="switch"], [role="checkbox"], [contenteditable]`)) return { why: 'unsupported', name }
  return undefined
}

/** Written letter by letter; everything else takes its value at once. */
export function spelled(element: HTMLElement): boolean {
  const control = controlOf(element)
  if (control instanceof HTMLTextAreaElement || control.isContentEditable) return true
  return control instanceof HTMLInputElement && ['text', 'search', 'email', 'tel', 'url', 'password'].includes(control.type)
}

/** Lets the page answer: Vue renders, a rule marks its field. */
async function settled(): Promise<void> {
  await nextTick()
  await new Promise(resolve => setTimeout(resolve))
  await nextTick()
}

/** How long the page may take to answer a press, and how often it is asked, in ms. */
const answers = 30_000
const again = 100

/** What the page reports as gone wrong right now, in its own words: a dialog's error, a Banner, a Toast. */
const complaints = (): Map<Element, string> => new Map([...document.querySelectorAll('[role="alert"]')].filter(alert => !alert.closest('[data-agent-ui]')).map(alert => [alert, short(alert.textContent)] as const).filter(([, words]) => words !== ''))

/**
 * What becomes of a press: call it before, and the answer after. While the button, its form or its
 * dialog says `aria-busy` nothing is decided; what is reported as wrong then was the answer.
 */
export function answerTo(control: HTMLElement): () => Promise<Refusal | undefined> {
  const form = isSubmit(control) ? control.form : null
  const places = [control, form, control.closest('dialog')]
  let before = complaints()
  // Taken away since: said a second time it is an answer again.
  const kept = (): void => { const now = complaints(); before = new Map([...before].filter(([alert, words]) => now.get(alert) === words)) }
  return async () => {
    await settled()
    kept()
    for (let waited = 0; places.some(place => place?.isConnected && place.getAttribute('aria-busy') === 'true'); waited += again) {
      if (waited >= answers) return { why: 'unanswered', name: nameOf(control) }
      await new Promise(resolve => setTimeout(resolve, again))
      kept()
    }
    await settled()
    const [, wrong] = [...complaints()].find(([alert, words]) => before.get(alert) !== words) ?? []
    return (form ? formRefusal(form) : undefined) ?? (wrong === undefined ? undefined : { why: 'invalid', name: nameOf(control), hint: wrong })
  }
}

/** A real click, and what became of it. */
export async function press(element: HTMLElement): Promise<Refusal | undefined> {
  const control = controlOf(element)
  const form = isSubmit(control) ? control.form : null
  // Asked before the click, or the browser's own bubble would cover what the page says.
  if (form && !form.noValidate && !form.checkValidity()) return fieldRefusal(form.querySelector<HTMLInputElement>(':invalid:not(fieldset)'))
  const answer = answerTo(control)
  // As under a finger: a dialog that opens now knows where the focus goes back to.
  control.focus({ preventScroll: true })
  element.click()
  return answer()
}

/** The first field the page marked as wrong. */
export function formRefusal(form: HTMLFormElement): Refusal | undefined {
  return form.isConnected ? fieldRefusal(form.querySelector<HTMLInputElement>('[aria-invalid="true"]')) : undefined
}

/** What a field says about its value: the page's own words, else the browser's. */
export function fieldRefusal(field: HTMLInputElement | null): Refusal | undefined {
  if (!field) return undefined
  const said = field.getAttribute('aria-describedby')?.split(' ').map(id => document.getElementById(id)?.textContent).join(' ')
  return { why: 'invalid', name: nameOf(field), hint: short(said) || field.validationMessage }
}

/** Past the property a framework may have wrapped, then the event it listens to. */
function write(control: HTMLElement, value: string): void {
  if (control.isContentEditable) control.textContent = value
  else {
    const kind = control instanceof HTMLTextAreaElement ? HTMLTextAreaElement : control instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement
    Object.getOwnPropertyDescriptor(kind.prototype, 'value')!.set!.call(control, value)
  }
  control.dispatchEvent(new Event('input', { bubbles: true }))
}

const same = (a: string, b: string): boolean => short(a).toLocaleLowerCase() === short(b).toLocaleLowerCase()
const yes = ['true', 'yes', 'on', '1', 'checked']
const no = ['false', 'no', 'off', '0', 'unchecked', '']

/** The part of a text that is written so far, while it is spelled. */
export function spell(element: HTMLElement, value: string): void {
  const control = controlOf(element)
  if (document.activeElement !== control) control.focus({ preventScroll: true })
  write(control, value)
}

/** Gives a control its value and reads it back: what the page did not keep was not done. */
export async function fill(element: HTMLElement, value: string): Promise<Refusal | undefined> {
  const control = controlOf(element)
  const name = nameOf(control)
  if (control instanceof HTMLSelectElement) return select(control, value)
  if (control instanceof HTMLInputElement && control.type === 'radio') return radio(control, value)
  if (control.matches('[type="checkbox"], [role="switch"], [role="checkbox"]')) return tick(control, value)
  if (control.matches(picker)) return pick(control, value)
  const before = short(textOf(control))
  spell(control, value)
  const chooses = control.getAttribute('role') === 'combobox'
  if (chooses) await choose(() => document.getElementById(control.getAttribute('aria-controls') ?? ''), value)
  control.dispatchEvent(new Event('change', { bubbles: true }))
  // Left as a person leaves it: some fields put back what they do not know only then.
  control.blur()
  await settled()
  const after = short(textOf(control))
  if (chooses && value !== '') {
    // It keeps a text it does not know and says so: Escape takes that back, as a person would.
    if ((control as Texted).validity?.customError) control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    else if (hasToken(control, value) || (after !== '' && (after !== before || same(after, value)))) return undefined
    return { why: 'option', name, value }
  }
  if (value !== '' && (after === '' || (after === before && !same(after, value)))) return { why: 'unchanged', name, value }
  return undefined
}

/** A TokenField: what it took stands beside the text, which is empty again. */
const hasToken = (control: HTMLElement, value: string): boolean => [...control.parentElement?.querySelectorAll<HTMLElement>('li[data-value]') ?? []].some(token => token.dataset['value'] === value || same(token.textContent ?? '', value))

const textOf = (control: HTMLElement): string => (control.isContentEditable ? control.textContent ?? '' : (control as Texted).value)

function select(control: HTMLSelectElement, value: string): Refusal | undefined {
  const options = [...control.options].filter(option => !option.disabled)
  const option = options.find(each => each.value === value) ?? options.find(each => same(each.text, value))
  if (!option) return { why: 'option', name: nameOf(control), value }
  write(control, option.value)
  control.dispatchEvent(new Event('change', { bubbles: true }))
  return undefined
}

async function radio(control: HTMLInputElement, value: string): Promise<Refusal | undefined> {
  const group = [...(control.form ?? document).querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${CSS.escape(control.name)}"]`)]
  const chosen = group.find(each => each.value === value) ?? group.find(each => same(nameOf(each), value))
  const legend = short(control.closest('fieldset')?.querySelector('legend')?.textContent) || control.name
  if (!chosen || chosen.matches(':disabled')) return { why: 'option', name: legend, value }
  chosen.click()
  await settled()
  return chosen.checked ? undefined : { why: 'unchanged', name: legend, value }
}

const ticked = (control: HTMLElement): boolean => (control instanceof HTMLInputElement ? control.checked : control.getAttribute('aria-checked') === 'true')

async function tick(first: HTMLElement, value: string): Promise<Refusal | undefined> {
  const word = value.trim().toLowerCase()
  // Several boxes of one name: the value says which one.
  const box = yes.includes(word) || no.includes(word) ? first
    : [...document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${CSS.escape((first as HTMLInputElement).name)}"]`)].find(each => each.value === value || same(nameOf(each), value))
  if (!box) return { why: 'option', name: nameOf(first), value }
  const wanted = !no.includes(word)
  if (ticked(box) === wanted) return undefined
  box.click()
  await settled()
  return ticked(box) === wanted ? undefined : { why: 'unchanged', name: nameOf(box), value }
}

/** How long a list of suggestions may take, in ms. */
const patience = 2000

/**
 * Takes the entry that is meant: the one that says exactly this, or the only one left. Options that
 * stand for a value carry it (`data-value`, as in Combobox); a list of commands does not and is left alone,
 * because choosing there would run something. Answers the entry it took.
 */
async function choose(listbox: () => Element | null | undefined, value: string): Promise<HTMLElement | undefined> {
  const wanted = short(value).toLocaleLowerCase()
  for (let waited = 0; waited < patience; waited += 50) {
    await new Promise(resolve => setTimeout(resolve, 50))
    const options = [...listbox()?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? []]
    if (options.length > 0 && options.every(option => option.dataset['value'] === undefined)) return undefined
    // The list may still be the one of the letters before: then none of it fits.
    const near = options.filter(option => short(option.textContent).toLocaleLowerCase().includes(wanted))
    const exact = options.find(option => option.dataset['value'] === value) ?? near.find(option => [option, ...option.querySelectorAll('*')].some(part => part.childElementCount === 0 && same(part.textContent ?? '', value)))
    const meant = exact ?? (near.length === 1 && options.length === 1 ? near[0] : undefined)
    if (meant) {
      // Where several can be chosen a second press would take it away again.
      if (meant.getAttribute('aria-selected') !== 'true') meant.click()
      return meant
    }
    if (near.length > 1) return undefined
  }
  return undefined
}

/** Opens the list of a picker, looks for the value as a person would, and closes it again. */
async function pick(control: HTMLElement, value: string): Promise<Refusal | undefined> {
  const isOpen = (): boolean => control.getAttribute('aria-expanded') === 'true'
  const panel = control.parentElement!
  if (!isOpen()) control.click()
  await settled()
  const field = panel.querySelector<HTMLInputElement>('input[role="combobox"]')
  if (field) write(field, value)
  const taken = await choose(() => panel.querySelector('[role="listbox"]'), value)
  await settled()
  if (isOpen()) control.click()
  // It is named with what is chosen: "Status: Open".
  return taken ? undefined : { why: 'option', name: nameOf(control).replace(/:.*$/, ''), value }
}
