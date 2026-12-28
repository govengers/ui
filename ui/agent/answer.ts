// answer: what the page makes of a press. A step that did nothing must never count as done, so this waits
// for the call behind it and reads what the page says: a field that is marked, a dialog's error, a Toast.
import { nextTick } from 'vue'
import { isSubmit, nameOf, short } from './control'
import type { Refusal } from './refusal'

/** Lets the page answer: Vue renders, a rule marks its field. */
export async function settled(): Promise<void> {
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
