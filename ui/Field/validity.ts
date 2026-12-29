// validity: what is wrong with a control and when to say so, in one place, so that a Field, useSubmit
// and useLiveForm say the same sentence at the same moment. The browser does the checking, the words
// are ours, its bubbles are never shown.

export type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
export type Translate = (key: string, named?: Record<string, unknown>) => string

/** A control that takes part in checking: not a button, not disabled, not read only. */
export function isControl(target: EventTarget | null): target is Control {
  return target instanceof Element && target.matches('input, select, textarea') && (target as Control).willValidate
}

/** What a control holds, to see later whether it still holds it. */
export function held(control: Control): string {
  // Of a list with several chosen `value` is only the first.
  if (control instanceof HTMLSelectElement) return [...control.selectedOptions].map((option) => option.value).join('\n')
  if (!(control instanceof HTMLInputElement)) return control.value
  if (control.type !== 'radio' && control.type !== 'checkbox') return control.value
  // Those of one name are one control: it holds the values of the ones that are on.
  const group = control.name ? [...(control.form ?? document).querySelectorAll<HTMLInputElement>(`input[type="${control.type}"]`)].filter((each) => each.name === control.name) : [control]
  return group.filter((each) => each.checked).map((each) => each.value).join('\n')
}

/** Controls whose reason is about a text that is still being typed: it is said when they are left, not with every letter. */
const unsaid = new WeakSet<Control>()
export const sayLater = (control: Control, later: boolean): void => void unsaid[later ? 'add' : 'delete'](control)
export const saidLater = (control: Control): boolean => unsaid.has(control)

/** What each control held when somebody came to it. */
const came = new WeakMap<Control, string>()

/**
 * Whether leaving this control is the moment to say that it is wrong: a change event says so, or it
 * holds something else than when somebody came. One that was only passed through stays in peace until
 * the form is sent, and so does one in a dialog that is on its way out: "I do not want this" is no wrong answer.
 */
export function isDue(control: Control, changed: boolean): boolean {
  if (control.closest('dialog:not([open]), dialog[data-closing]')) return false
  return !control.validity.valid && (changed || held(control) !== (came.get(control) ?? held(control)))
}

/** Why the browser does not take what a control holds, in the application's words. A `pattern` explains itself in the control's `title`. */
export function validityText(control: Control, t: Translate): string {
  const { validity, type } = control
  const { min, max, step, minLength, maxLength } = control as HTMLInputElement
  // Set by a piece or a page with setCustomValidity: a sentence already.
  if (validity.customError) return control.validationMessage
  if (validity.valueMissing) return t(type === 'checkbox' ? 'ui.fieldTick' : type === 'radio' || type.startsWith('select') ? 'ui.fieldChoose' : 'ui.fieldMissing')
  if (validity.badInput) return t(type === 'number' ? 'ui.fieldNumber' : 'ui.fieldDate')
  if (validity.typeMismatch) return t(type === 'url' ? 'ui.fieldUrl' : 'ui.fieldEmail')
  if (validity.tooShort) return t('ui.fieldShortBy', { n: minLength - control.value.length })
  if (validity.tooLong) return t('ui.fieldLong', { n: maxLength })
  if (validity.rangeUnderflow) return t('ui.fieldMin', { n: min })
  if (validity.rangeOverflow) return t('ui.fieldMax', { n: max })
  if (validity.stepMismatch) return t('ui.fieldStep', { n: step || 1 })
  return control.title || t('ui.fieldPattern')
}

/** What servers say about a field, and what we say instead. */
const phrases: readonly [RegExp, string][] = [
  [/^(is )?required|^must not be (empty|blank|null)/i, 'ui.fieldMissing'],
  [/^must be (a valid |an )?e-?mail( address)?$/i, 'ui.fieldEmail'],
  [/^must be one of /i, 'ui.fieldChoose'],
  [/^must be a (finite )?number$/i, 'ui.fieldNumber'],
  [/^must be (?:a number of )?at least (?<n>-?[\d.]+)$/i, 'ui.fieldMin'],
  [/^must be (?:a number of )?at most (?<n>-?[\d.]+)$/i, 'ui.fieldMax'],
  [/^must have at least (?<n>\d+) characters$/i, 'ui.fieldShort'],
  [/^must have at most (?<n>\d+) characters$/i, 'ui.fieldLong'],
  [/^(is |must be )?(already )?(taken|in use|unique)$|already exists$/i, 'ui.fieldTaken'],
]

/** One refused field as a sentence: the server's phrase in our words where we know it, else the phrase as a sentence. A code is never shown. */
export function fieldText(raw: string, t: Translate): string {
  for (const [phrase, key] of phrases) {
    const match = phrase.exec(raw.trim())
    if (match) return t(key, { ...match.groups })
  }
  const text = raw.trim()
  // A code for programs ("EMAIL_BLOCKED", "invalid"), or nothing at all.
  if (/^(?:[a-z][\w.:-]*|[A-Z][A-Z\d_.:-]+)?$/.test(text)) return t('ui.fieldRefused')
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`
}

// An error line that comes or goes moves what stands under it. The press that leaves a field ends in a
// click on what was under the pointer when it went down, so the line waits for that click (D96). One
// set of listeners for the page: a field learns too late that a press took its focus.
const down = new Set<number>()
const waiting = new Set<() => void>()

function landed(): void {
  // One task later: the click comes after pointerup.
  if (down.size === 0 && waiting.size > 0) setTimeout(() => {
    const acts = [...waiting]
    waiting.clear()
    for (const act of acts) act()
  })
}
function lift({ pointerId }: PointerEvent): void {
  down.delete(pointerId)
  landed()
}
/** How long after a finger is up its click can still come, in ms. */
const tap = 400
/** A context menu takes the release, a window that loses the focus never sees it: neither ends in a click. After a click nothing is on its way. */
function forget(): void {
  down.clear()
  landed()
}
if (typeof window !== 'undefined') {
  window.addEventListener('focusin', ({ target }) => {
    if (isControl(target)) came.set(target, held(target))
  }, true)
  window.addEventListener('pointerdown', (event) => void down.add(event.pointerId), true)
  window.addEventListener('pointercancel', lift, true)
  // A finger is up before the browser moves the focus and clicks: its press ends with the click, or without one.
  window.addEventListener('pointerup', (event) => {
    if (/touch|pen/.test(event.pointerType)) setTimeout(() => lift(event), tap)
    else lift(event)
  }, true)
  window.addEventListener('click', forget, true)
  window.addEventListener('contextmenu', forget, true)
  // Not capturing: the window's own blur, not every element's.
  window.addEventListener('blur', forget)
}

/** Runs `act` when no press is on its way any more, at once without one. The same function waits only once. */
export function afterPress(act: () => void): void {
  if (down.size === 0) act()
  else waiting.add(act)
}
