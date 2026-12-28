// What a reload would lose. The page is asked the way the browser asks it, with `beforeunload`: a form
// with a leave guard and a running upload answer that already. What nobody guards, a comment half
// written, is known from the typing itself.
import { onBeforeUnmount, onMounted } from 'vue'

export interface Loss {
  /** The field somebody typed in, by its label; without it the page itself said that something is not saved. */
  typed?: string | true
  /** The field itself, for the way back to it. */
  field?: HTMLElement
  /** So many other fields were changed, too. */
  others?: number
}

/** The same as was said before: nothing came to it. */
export const sameLoss = (now: Loss, said: Loss | undefined): boolean => said !== undefined && now.typed === said.typed && now.field === said.field && now.others === said.others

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
  /** The person said yes: the next time, and only then, the browser does not ask once more. */
  allow: (yes: boolean) => void
}

/** Follows the page while the component lives. `more` is what only the application knows. */
export function useUnsaved(more: () => boolean): Unsaved {
  /** What stood in a field before somebody typed in it, the last one typed in at the end. */
  const typed = new Map<HTMLElement, string>()
  /** What stood in the one that has the focus when it came there. */
  let entered: { field: HTMLElement; text: string } | undefined
  let allowed = false
  const fieldOf = (event: Event): HTMLElement | null | undefined => (event.target as Element).closest?.<HTMLElement>(fields)
  function onFocus(event: Event): void {
    const field = fieldOf(event)
    entered = field ? { field, text: textOf(field) } : undefined
  }
  function onInput(event: Event): void {
    const field = fieldOf(event)
    if (!field || field.closest('[role="search"]')) return
    const before = typed.get(field) ?? (entered?.field === field ? entered.text : '')
    typed.delete(field)
    typed.set(field, before)
  }
  function onUnload(event: Event): void {
    if (!allowed) return
    allowed = false
    event.stopImmediatePropagation()
  }
  onMounted(() => {
    document.addEventListener('focusin', onFocus, true)
    document.addEventListener('input', onInput, true)
    // Now, not when it is needed: for this event a browser calls the listeners in the order they came,
    // so the guard of a form that is opened later has to stand behind this one.
    window.addEventListener('beforeunload', onUnload, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('focusin', onFocus, true)
    document.removeEventListener('input', onInput, true)
    window.removeEventListener('beforeunload', onUnload, true)
  })
  function loss(): Loss | undefined {
    if (more() || guarded()) return {}
    for (const field of typed.keys()) if (!field.isConnected) typed.delete(field)
    // Emptied is changed, too. The one typed in last is the one a person remembers.
    const [field, ...others] = [...typed].filter(([each, before]) => textOf(each) !== before).map(([each]) => each).reverse()
    return field && { typed: labelOf(field) ?? true, field, others: others.length }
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
