// Where a field of the record stands on the page: the name in the patch is the `name` of its control.

/** The control of a field, the first one of a group; a Switch has `data-field`. */
export function controlOf(form: HTMLElement, name: string): HTMLElement | null {
  const key = CSS.escape(name)
  return form.querySelector<HTMLElement>(`[name="${key}"]:not([type="hidden"]), [data-field="${key}"]`)
}

/** The Field around it: label, control and the lines under it. */
export function fieldOf(form: HTMLElement, name: string): HTMLElement | null {
  return controlOf(form, name)?.closest<HTMLElement>('.ui-field') ?? null
}

/** What the page calls it, without the star of a required one; the bare name when it is not on the page. */
export function labelOf(form: HTMLElement, name: string): string {
  const control = controlOf(form, name)
  const label = control?.closest('fieldset.ui-field')?.querySelector('legend') ?? (control as HTMLInputElement | null)?.labels?.[0]
  return (label?.firstElementChild ?? label)?.textContent?.trim() || control?.getAttribute('aria-label') || name
}

/** The focus goes there, and all of the field can be seen, with its label and clear of a bar at the bottom. */
export function goTo(form: HTMLElement, name: string, how: ScrollBehavior = 'smooth'): void {
  const control = controlOf(form, name)
  control?.focus({ preventScroll: true })
  const field = control?.closest('.ui-field') ?? control
  const box = field?.getBoundingClientRect()
  if (!field || !box || (box.top >= 0 && box.bottom <= window.innerHeight * 0.8)) return
  const still = getComputedStyle(document.documentElement).getPropertyValue('--ui-motion').trim() === '0'
  field.scrollIntoView({ block: 'center', behavior: still ? 'instant' : how })
}
