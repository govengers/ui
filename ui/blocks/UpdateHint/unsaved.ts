// What a reload would lose. The page is asked the way the browser asks it, with `beforeunload`: a form
// with a leave guard and a running upload answer that already. What nobody guards, a comment half
// written, is known from the typing itself.
import { onBeforeUnmount, onMounted } from 'vue'

export interface Loss {
  /** The page itself said that something is not saved. */
  page: boolean
  /** The field somebody typed in, by its label. */
  typed?: string | true
  /** The field itself, for the way back to it. */
  field?: HTMLElement
  /** The other fields that were changed, too. */
  others?: readonly HTMLElement[]
}

/** The same as was said before: nothing came to it. */
export function sameLoss(now: Loss, said: Loss | undefined): boolean {
  const [others, before] = [now.others ?? [], said?.others ?? []]
  return said !== undefined && now.page === said.page && now.typed === said.typed && now.field === said.field && others.length === before.length && others.every((field) => before.includes(field))
}

/** Text a person writes. A search is quickly typed again. */
const fields = 'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type="search"], [type="checkbox"], [type="radio"], [type="file"], [type="hidden"], [role="combobox"], [role="searchbox"])'

/** True when something on the page would hold the browser back. */
export function guarded(): boolean {
  return !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
}

const textOf = (field: HTMLElement): string => ('value' in field ? String(field.value) : field.textContent ?? '').trim()

function labelOf(field: HTMLElement): string | undefined {
  const label = (field as HTMLInputElement).labels?.[0]?.textContent ?? field.getAttribute('aria-label')
  return label?.trim().replace(/\s+/g, ' ') || undefined
}

export interface Unsaved {
  /** What a reload would lose now. */
  loss: () => Loss | undefined
  /** The person said yes: the next time, and only then, the browser does not ask once more. Whoever goes on working before it is asked again. */
  allow: (yes: boolean) => void
}

/**
 * Follows the page while the component lives. `more` is what only the application knows, and that takes in a text it keeps
 * for a field that is not on the page now: one that is gone may as well have been saved, as in place or in a dialog.
 */
export function useUnsaved(more: () => boolean): Unsaved {
  /** What stood in a field before somebody typed in it, and what they typed; the last one typed in at the end. */
  const typed = new Map<HTMLElement, { before: string; now: string }>()
  /** What stood in the one that is typed in before that. */
  let entered: { field: HTMLElement; text: string } | undefined
  let allowed = false
  const fieldOf = (event: Event): HTMLElement | null | undefined => (event.target as Element).closest?.<HTMLElement>(fields)
  /** Empty, and not by hand: the page has saved what was in it, and what comes next is new. */
  const saved = (field: HTMLElement): boolean => textOf(field) === '' && (typed.get(field)?.now ?? '') !== ''
  /** Before each stroke, too: a field that was sent with Enter keeps the focus. */
  function onEnter(event: Event): void {
    const field = fieldOf(event)
    if (field && saved(field)) typed.delete(field)
    entered = field ? { field, text: typed.get(field)?.before ?? textOf(field) } : undefined
  }
  const goesOn = (event: Event): void => {
    if (!(event as KeyboardEvent).repeat) allowed = false
  }
  function onInput(event: Event): void {
    const field = fieldOf(event)
    if (!field || field.closest('[role="search"]')) return
    const before = entered?.field === field ? entered.text : typed.get(field)?.before ?? ''
    typed.delete(field)
    typed.set(field, { before, now: textOf(field) })
  }
  function onUnload(event: Event): void {
    if (!allowed) return
    allowed = false
    event.stopImmediatePropagation()
  }
  const listeners = [['focusin', onEnter], ['beforeinput', onEnter], ['input', onInput], ['input', goesOn], ['keydown', goesOn], ['pointerdown', goesOn]] as const
  onMounted(() => {
    for (const [type, listener] of listeners) document.addEventListener(type, listener, true)
    // Now, not when it is needed: for this event a browser calls the listeners in the order they came,
    // so the guard of a form that is opened later has to stand behind this one.
    window.addEventListener('beforeunload', onUnload, true)
  })
  onBeforeUnmount(() => {
    for (const [type, listener] of listeners) document.removeEventListener(type, listener, true)
    window.removeEventListener('beforeunload', onUnload, true)
  })
  function loss(): Loss | undefined {
    const page = more() || guarded()
    for (const field of typed.keys()) if (!field.isConnected || saved(field)) typed.delete(field)
    // Emptied is changed, too. The one typed in last is the one a person remembers.
    const [field, ...others] = [...typed].filter(([each, { before }]) => textOf(each) !== before).map(([each]) => each).reverse()
    return field ? { page, typed: labelOf(field) ?? true, field, others } : page ? { page } : undefined
  }
  return { loss, allow: (yes) => { allowed = yes } }
}

/** Loads an address anew, also one that differs from this one by its hash only. */
export function load(href?: string): void {
  if (href === undefined) return window.location.reload()
  const to = new URL(href, window.location.href)
  const same = to.pathname === window.location.pathname && to.search === window.location.search
  window.location.assign(to)
  if (same) window.location.reload()
}
