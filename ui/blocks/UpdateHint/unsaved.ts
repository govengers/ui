// What a reload would lose. The page is asked the way the browser asks it, with `beforeunload`: a form
// with a leave guard and a running upload answer that already. What nobody guards, a comment half
// written, is known from the typing itself.
import { onBeforeUnmount, onMounted } from 'vue'

export interface Loss {
  /** The field somebody typed in, by its label; without it the page itself said that something is not saved. */
  typed?: string | true
  /** The field itself, for the way back to it. */
  field?: HTMLElement
}

/** Text a person writes. A search and a filter are quickly typed again. */
const fields = 'textarea, [contenteditable]:not([contenteditable="false"]), form input:not([type="search"], [type="checkbox"], [type="radio"], [type="file"], [type="hidden"], [role="combobox"])'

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
  /** The person said yes: until it is taken back, the browser does not ask a second time. */
  allow: (yes: boolean) => void
}

/** Follows the page while the component lives. `more` is what only the application knows. */
export function useUnsaved(more: () => boolean): Unsaved {
  const typed = new Set<HTMLElement>()
  let allowed = false
  function onInput(event: Event): void {
    const field = (event.target as Element).closest?.<HTMLElement>(fields)
    if (field && !field.closest('[role="search"]')) typed.add(field)
  }
  function onUnload(event: Event): void {
    if (allowed) event.stopImmediatePropagation()
  }
  onMounted(() => {
    document.addEventListener('input', onInput, true)
    // Now, not when it is needed: for this event a browser calls the listeners in the order they came,
    // so the guard of a form that is opened later has to stand behind this one.
    window.addEventListener('beforeunload', onUnload, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('input', onInput, true)
    window.removeEventListener('beforeunload', onUnload, true)
  })
  function loss(): Loss | undefined {
    if (more() || guarded()) return {}
    for (const field of typed) if (!field.isConnected) typed.delete(field)
    // The one typed in last is the one a person remembers.
    const field = [...typed].reverse().find((each) => textOf(each) !== '')
    return field && { typed: labelOf(field) ?? true, field }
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
