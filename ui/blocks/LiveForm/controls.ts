// Where a field of the record stands on the page: the name in the patch is the `name` of its control.
import { formatDate, formatNumber } from '../../format'
import { unfold } from '../../focus'
import type { Translate } from '../../submit'

/** The control of a field, the first one of a group; a Switch has `data-field`. */
export function controlOf(form: HTMLElement, name: string): HTMLElement | null {
  const key = CSS.escape(name)
  return form.querySelector<HTMLElement>(`[name="${key}"]:not([type="hidden"]), [data-field="${key}"]`)
}

/** The Field around it: label, control and the lines under it. */
export function fieldOf(form: HTMLElement, name: string): HTMLElement | null {
  return controlOf(form, name)?.closest<HTMLElement>('.ui-field') ?? null
}

/** What names a control by itself: the words of a box, a Switch or a radio. */
function ownWords(control: Element | null): string | undefined {
  const id = control?.getAttribute('aria-labelledby')
  return id ? document.getElementById(id)?.textContent?.trim() || undefined : undefined
}

/** What the page calls it, without the star of a required one; the bare name when it is not on the page. */
export function labelOf(form: HTMLElement, name: string): string {
  const control = controlOf(form, name)
  const group = control?.closest('fieldset.ui-field')?.querySelector('legend')
  const label = group ?? (control as HTMLInputElement | null)?.labels?.[0]
  return (!group && ownWords(control)) || (label?.firstElementChild ?? label)?.textContent?.trim() || control?.getAttribute('aria-label') || name
}

const isEmpty = (value: unknown): boolean => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/** Whether the control shows its value as it is: a Combobox shows the name of a code, a MoneyInput euros for cents. */
function showsItself(control: HTMLElement, value: unknown, locale: string): boolean {
  if (control.matches('[type="password"]')) return false
  if (Array.isArray(value)) return value.length > 0 && value.every((each) => control.closest('.ui-field')?.textContent?.includes(String(each)))
  const text = (control as HTMLInputElement).value
  if (isEmpty(value)) return control.getAttribute('role') !== 'combobox'
  return text === String(value) || (typeof value === 'number' && text === formatNumber(value, locale))
}

/** The words beside one choice of a Select, of boxes or of radios, by its value. */
function optionWords(form: HTMLElement, control: HTMLElement, value: string): string | undefined {
  if (control instanceof HTMLSelectElement) return [...control.options].find((option) => option.value === value)?.text.trim()
  if (!control.matches('[type="checkbox"], [type="radio"]')) return undefined
  const boxes = form.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape((control as HTMLInputElement).name)}"]`)
  return ownWords([...boxes].find((box) => box.value === value) ?? null)
}

/**
 * A value of a field as the page would show it: the name of an option, "Yes", a date. Empty for nothing;
 * undefined for what the page shows in other words than these: rather nothing than "200,000" for 2,000.00.
 * `current` is what the control holds now.
 */
export function readingOf(form: HTMLElement | null, name: string, value: unknown, current: unknown, { t, locale }: { t: Translate; locale: string }): string | undefined {
  if (isEmpty(value)) return ''
  if (typeof value === 'boolean') return t(value ? 'ui.yes' : 'ui.no')
  const control = form && controlOf(form, name)
  const listed = (Array.isArray(value) ? value : [value]).map((each) => (form && control ? optionWords(form, control, String(each)) : undefined))
  if (listed.every((each) => each !== undefined)) return new Intl.ListFormat(locale).format(listed)
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)) return formatDate(value, locale)
  if (control && !showsItself(control, current, locale)) return undefined
  if (typeof value === 'number') return formatNumber(value, locale)
  return Array.isArray(value) ? new Intl.ListFormat(locale).format(value.map(String)) : String(value)
}

/** The focus goes there, and all of the field can be seen, with its label and clear of a bar at the bottom. */
export function goTo(form: HTMLElement, name: string, how: ScrollBehavior = 'smooth'): void {
  const control = controlOf(form, name)
  // Nobody can be led into a part that is turned off.
  if (control?.closest('[inert]')) return
  if (control) unfold(control)
  control?.focus({ preventScroll: true })
  const field = control?.closest('.ui-field') ?? control ?? form.querySelector(`[data-conflict="${CSS.escape(name)}"]`)
  const box = field?.getBoundingClientRect()
  if (!field || !box || (box.top >= 0 && box.bottom <= window.innerHeight * 0.8)) return
  const still = getComputedStyle(document.documentElement).getPropertyValue('--ui-motion').trim() === '0'
  field.scrollIntoView({ block: 'center', behavior: still ? 'instant' : how })
}

const writes = 'textarea, input:not([type="checkbox"], [type="radio"], [type="range"])'

/** The Button that was pressed goes with its line: the focus goes to the field; on a touch screen, where that brings the keyboard, to Save. */
export function focusAfter(form: HTMLElement | null, name: string): void {
  const control = form && controlOf(form, name)
  const next = control?.matches(writes) && matchMedia('(pointer: coarse)').matches ? form?.querySelector<HTMLElement>('[type="submit"]') : control
  next?.focus({ preventScroll: true })
}

/**
 * Writes over a text as a person would, so that the browser's own undo brings back what stood there. Not
 * where the control is no text or shows another one than it holds, and not under a finger, where it brings
 * the keyboard: the value is set afterwards in any case.
 */
export function typeOver(form: HTMLElement | null, name: string, value: unknown, current: unknown): void {
  const control = form && controlOf(form, name) as HTMLInputElement | HTMLTextAreaElement | null
  if (!control?.matches(writes) || control.value !== String(current ?? '') || !(isEmpty(value) || typeof value === 'string') || matchMedia('(pointer: coarse)').matches) return
  control.focus({ preventScroll: true })
  control.select()
  document.execCommand?.(isEmpty(value) ? 'delete' : 'insertText', false, String(value ?? ''))
}
