// control: the control that is meant by an element, and what a person calls it.

const controls = 'input:not([type="hidden"]), select, textarea, button, a[href], [role="switch"], [role="checkbox"], [contenteditable]:not([contenteditable="false"])'

/** The control a step is about: itself, the control of a label, the field in a wrapper. */
export function controlOf(element: HTMLElement): HTMLElement {
  if (element.matches(controls)) return element
  return element.closest<HTMLElement>('a[href], button') ?? element.closest('label')?.control ?? element.querySelector<HTMLElement>(controls) ?? element
}

/** Words on one line, without the star of a required field. */
export const short = (text: string | null | undefined): string => (text ?? '').replace(/\s+/g, ' ').replace(/ \*$/, '').trim()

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
