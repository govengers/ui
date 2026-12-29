// act: does on the page what a step asks for, the way a press or typing would, and says when it could
// not. A step that did nothing must never count as done: the person watching has only the agent's word.
import { isApple } from '../shortcuts'
import { answerTo, fieldRefusal, settled } from './answer'
import { controlOf, isSubmit, nameOf, short } from './control'
import type { Refusal } from './refusal'
import { came, resolveTarget, type DriveTarget } from './types'

type Texted = HTMLInputElement | HTMLTextAreaElement
/** A button that opens a list of values, as ValuePicker is one. */
const picker = 'button[name][aria-haspopup][aria-expanded]'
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

/** What keeps the form from being sent, read before the press: the browser holds the press back then. */
function unsent(control: HTMLElement): Refusal | undefined {
  const form = isSubmit(control) ? control.form : null
  return form && !form.noValidate && !form.checkValidity() ? fieldRefusal(form.querySelector<HTMLInputElement>(':invalid:not(fieldset)')) : undefined
}

/** The person presses it themselves: call it while they do, the answer says what became of it. */
export function pressed(element: HTMLElement): () => Promise<Refusal | undefined> {
  const control = controlOf(element)
  const refusal = blocked(element, false) ?? unsent(control)
  return refusal ? async () => refusal : answerTo(control)
}

/** A real click, and what became of it. */
export async function press(element: HTMLElement): Promise<Refusal | undefined> {
  const control = controlOf(element)
  // Asked at the last moment: it may have been taken out of use since it was found. And before the click, or
  // the browser's own bubble would cover what the page says.
  const refusal = blocked(element, false) ?? unsent(control)
  if (refusal) return refusal
  const answer = answerTo(control)
  // As under a finger: a dialog that opens now knows where the focus goes back to.
  control.focus({ preventScroll: true })
  ;(covers(control, element) ? control : element).click()
  return answer()
}

/** In the middle of the element lies its control, over all of it as the name in a FileTile does: that is what a finger hits, and a click on the box around it would do nothing. */
function covers(control: HTMLElement, element: HTMLElement): boolean {
  if (control === element || !element.contains(control)) return false
  const { left, top, width, height } = element.getBoundingClientRect()
  return control.contains(document.elementFromPoint?.(left + width / 2, top + height / 2) ?? null)
}

/** From one key to the next, so that each can be seen, and how long the page has to follow the last one, in ms. */
export const stroke = 300
const follows = 2000

/** So many changes are taken back to find the thing where the keys begin, and how long the page has for each, in ms. */
const undos = 3
const returns = 3000

/** Somebody has put it elsewhere: Undo takes back one change after the other until it stands there again, or there is none left. */
async function backTo(from: DriveTarget, live: () => boolean): Promise<HTMLElement | null> {
  for (let taken = 0; taken < undos && !came(from) && live(); taken += 1) {
    if (hit(document.body, 'Mod+z')) break
    for (let waited = 0; waited < returns && !came(from) && live(); waited += 50) await new Promise(resolve => setTimeout(resolve, 50))
  }
  return resolveTarget(from)
}

/**
 * Keys as a person presses them: on the control that is meant, then wherever the focus is by then, as the thing in the hand
 * takes it along. What has none, a heading or a page, hears them as it is. Answers once `until` is there, or that nothing came of them.
 * `from`: the thing where the keys begin; from anywhere else they would lead somewhere else.
 */
export async function strike(element: HTMLElement, keys: readonly string[], until: DriveTarget, live = (): boolean => true, beat = stroke, from?: DriveTarget): Promise<Refusal | undefined> {
  const begins = from ? await backTo(from, live) : element
  if (!live()) return undefined
  if (!begins) return { why: 'still', name: nameOf(controlOf(element)) }
  const control = begins.matches('[data-page]') ? begins : controlOf(begins)
  const name = nameOf(control)
  if (control.matches(':disabled, [aria-disabled="true"]')) return { why: 'disabled', name }
  control.focus({ preventScroll: true })
  const carries = document.activeElement === control
  for (const each of keys) {
    // Somebody pressed part of it already: a press more would go past it. In the hand nothing is there yet, so what is carried is still put down.
    if (!live() || came(until)) return undefined
    hit(carries && document.activeElement !== document.body ? document.activeElement as HTMLElement : control, each)
    await settled()
    await new Promise(resolve => setTimeout(resolve, beat))
  }
  for (let waited = 0; !came(until); waited += 50) {
    if (!live()) return undefined
    if (waited >= follows) return { why: 'still', name }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  return undefined
}

/** One key, down and up. Of a made event the browser makes nothing: Enter and Space press a button here. Answers whether the page left the key alone. */
function hit(on: HTMLElement, name: string): boolean {
  const parts = name.split('+')
  const last = parts.pop()!
  const key = last === 'Space' ? ' ' : last
  const [mod, shiftKey] = [parts.includes('Mod'), parts.includes('Shift')]
  const init = { key, shiftKey, ctrlKey: mod && !isApple(), metaKey: mod && isApple(), bubbles: true, cancelable: true }
  const goes = on.dispatchEvent(new KeyboardEvent('keydown', init))
  if (goes && !mod && (key === 'Enter' || key === ' ') && on.matches('button, summary, [role="button"], a[href]')) on.click()
  on.dispatchEvent(new KeyboardEvent('keyup', init))
  return goes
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

/** What a control holds, in the words `fill` takes. */
export function valueOf(element: HTMLElement): string {
  const control = controlOf(element)
  if (control.matches('[type="checkbox"], [type="radio"], [role="switch"], [role="checkbox"]')) return String(ticked(control))
  return control.matches(picker) ? short(control.textContent) : textOf(control)
}

/**
 * Gives a control its value and reads it back: what the page did not keep was not done. `live` says no
 * once the person took over: nothing is chosen for them any more.
 */
export async function fill(element: HTMLElement, value: string, live = (): boolean => true): Promise<Refusal | undefined> {
  const control = controlOf(element)
  const name = nameOf(control)
  if (control instanceof HTMLSelectElement) return select(control, value)
  if (control instanceof HTMLInputElement && control.type === 'radio') return radio(control, value)
  if (control.matches('[type="checkbox"], [role="switch"], [role="checkbox"]')) return tick(control, value)
  if (control.matches(picker)) return pick(control, value, live)
  const before = short(textOf(control))
  spell(control, value)
  const chooses = control.getAttribute('role') === 'combobox'
  if (chooses) await choose(() => document.getElementById(control.getAttribute('aria-controls') ?? ''), value, live)
  if (!live()) return undefined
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
  if (value === '' ? after !== '' : after === '' || (after === before && !same(after, value))) return { why: 'unchanged', name, value }
  return undefined
}

/** A TokenField: what it took stands beside the text, which is empty again. */
const hasToken = (control: HTMLElement, value: string): boolean => [...control.parentElement?.querySelectorAll<HTMLElement>('li[data-value]') ?? []].some(token => token.dataset['value'] === value || same(token.textContent ?? '', value))

const textOf = (control: HTMLElement): string => (control.isContentEditable ? control.textContent ?? '' : (control as Texted).value)

async function select(control: HTMLSelectElement, value: string): Promise<Refusal | undefined> {
  const options = [...control.options].filter(option => !option.disabled)
  const option = options.find(each => each.value === value) ?? options.find(each => same(each.text, value))
  if (!option) return { why: 'option', name: nameOf(control), value }
  write(control, option.value)
  control.dispatchEvent(new Event('change', { bubbles: true }))
  await settled()
  return control.value === option.value ? undefined : { why: 'unchanged', name: nameOf(control), value }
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

/** Something that is on or off, and the word that says which is wanted; undefined for any other control or value. */
export function wantsOn(control: HTMLElement, value: string): boolean | undefined {
  const word = value.trim().toLowerCase()
  if (!control.matches('[type="checkbox"], [role="switch"], [role="checkbox"]')) return undefined
  return yes.includes(word) ? true : no.includes(word) ? false : undefined
}

const ticked = (control: HTMLElement): boolean => (control instanceof HTMLInputElement ? control.checked : control.getAttribute('aria-checked') === 'true')

async function tick(first: HTMLElement, value: string): Promise<Refusal | undefined> {
  // Several boxes of one name: the value says which one.
  const meant = wantsOn(first, value)
  const box = meant !== undefined ? first
    : [...document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${CSS.escape((first as HTMLInputElement).name)}"]`)].find(each => each.value === value || same(nameOf(each), value))
  if (!box) return { why: 'option', name: nameOf(first), value }
  const wanted = meant ?? true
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
async function choose(listbox: () => Element | null | undefined, value: string, live: () => boolean): Promise<HTMLElement | undefined> {
  const wanted = short(value).toLocaleLowerCase()
  for (let waited = 0; waited < patience; waited += 50) {
    await new Promise(resolve => setTimeout(resolve, 50))
    if (!live()) return undefined
    const options = [...listbox()?.querySelectorAll<HTMLElement>('[role="option"]:not([aria-disabled="true"])') ?? []]
    if (options.length > 0 && options.every(option => option.dataset['value'] === undefined)) return undefined
    // The list may still be the one of the letters before: then none of it fits.
    const near = options.filter(option => short(option.textContent).toLocaleLowerCase().includes(wanted))
    const exact = options.find(option => option.dataset['value'] === value) ?? near.find(option => [option, ...option.querySelectorAll('*')].some(part => part.childElementCount === 0 && same(part.textContent ?? '', value)))
    const meant = exact ?? (near.length === 1 && options.length === 1 ? near[0] : undefined)
    if (meant) {
      // Where several can be chosen a second press would take it away again.
      if (meant.getAttribute('aria-selected') !== 'true' && !ticked(meant)) meant.click()
      return meant
    }
    if (near.length > 1) return undefined
  }
  return undefined
}

/** Opens the list of a picker, looks for the value as a person would, and closes it again. */
async function pick(control: HTMLElement, value: string, live: () => boolean): Promise<Refusal | undefined> {
  const isOpen = (): boolean => control.getAttribute('aria-expanded') === 'true'
  const panel = control.parentElement!
  if (!isOpen()) control.click()
  await settled()
  if (!live()) return undefined
  const field = panel.querySelector<HTMLInputElement>('input[role="combobox"]')
  if (field) write(field, value)
  const taken = await choose(() => panel.querySelector('[role="listbox"]'), value, live)
  await settled()
  if (!live()) return undefined
  if (isOpen()) control.click()
  // It is named with what is chosen: "Status: Open".
  return taken ? undefined : { why: 'option', name: nameOf(control).replace(/:.*$/, ''), value }
}
