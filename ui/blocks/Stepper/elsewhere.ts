// What is wrong in a step one is not on. The server refuses a field by its `name`; here is which step it
// stands in, and what is said about it until it holds something else.
import { reactive, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fieldText, held, validityText, type Control } from '../../Field/validity'
import type { StepItem } from './stepper'

export interface Wrong { step: string; text: string }

export interface Elsewhere {
  /** What is wrong in this step, the first of it. */
  in: (step: string) => Wrong | undefined
  /** What stands in the way of going on: not what somebody left as it was, that is for the server to say again. */
  open: (step: string) => Wrong | undefined
  /** For the fields of this step, by their `name`. */
  errors: (step: string) => Record<string, string>
  /** Whether this control was refused. */
  has: (control: Element) => boolean
  /** Sorts refused fields by the step they stand in; the first of those steps, when it is another one than `here`. */
  sortOut: (failure: unknown, here: string) => string | undefined
  /** Checks steps that are out of sight, whose fields the browser passes over; the first that is not right. */
  look: (steps: readonly StepItem[]) => string | undefined
  /** The field was changed: what was said about its old value is gone. */
  forgive: (control: Control) => void
  /** The step was left, and the browser and the page have nothing against it. What the server refused and nobody changed keeps its mark. */
  settle: (step: string) => void
  /** The step was passed over: nothing of it is sent, and nothing is said against it. */
  drop: (step: string) => void
}

export function useElsewhere(form: Readonly<Ref<HTMLFormElement | null>>, steps: () => readonly StepItem[]): Elsewhere {
  const { t } = useI18n()
  /** By the field's `name`, with what it held when it was refused. */
  const wrongs = reactive(new Map<string, Wrong & { held: string; refused?: boolean; left?: boolean }>())
  const stepOf = (control: Element | undefined): string | undefined => control?.closest<HTMLElement>('[data-step]')?.dataset['step']

  const open = (step: string): Wrong | undefined => [...wrongs.values()].find((wrong) => wrong.step === step && !wrong.left)

  return {
    in: (step) => [...wrongs.values()].find((wrong) => wrong.step === step),
    open,
    errors: (step) => Object.fromEntries([...wrongs].filter(([, wrong]) => wrong.step === step).map(([name, { text }]) => [name, text])),
    has: (control) => wrongs.has((control as Control).name),
    sortOut: (failure, here) => {
      const fields = Object.entries((failure as { fields?: Record<string, unknown> } | null)?.fields ?? {})
      const controls = [...form.value?.elements ?? []] as Control[]
      const found = fields.flatMap(([name, raw]) => {
        const control = controls.find((each) => each.name === name)
        const step = stepOf(control)
        return control && step !== undefined && typeof raw === 'string' ? [{ name, step, text: fieldText(raw, t), held: held(control) }] : []
      })
      const first = steps().find(({ key }) => found.some(({ step }) => step === key))?.key
      if (first === undefined || first === here) return undefined
      for (const { name, ...wrong } of found) wrongs.set(name, { ...wrong, refused: true })
      return first
    },
    look: (passed) => {
      for (const { key, check } of passed) {
        const panel = form.value?.querySelector<HTMLFieldSetElement>(`[data-step="${CSS.escape(key)}"]`)
        if (!panel) continue
        const asleep = panel.disabled
        // What is disabled is right in the eyes of the browser: awake for the length of the question.
        panel.disabled = false
        const controls = ([...panel.elements] as Control[]).filter((control) => control.name && control.willValidate)
        for (const control of controls) if (!control.validity.valid) wrongs.set(control.name, { step: key, text: validityText(control, t), held: held(control) })
        for (const [name, text] of Object.entries(check?.() ?? {})) {
          const control = controls.find((each) => each.name === name)
          wrongs.set(name, { step: key, text, held: control ? held(control) : '' })
        }
        panel.disabled = asleep
      }
      return passed.find(({ key }) => open(key))?.key
    },
    forgive: (control) => {
      const wrong = wrongs.get(control.name)
      if (wrong && held(control) !== wrong.held) wrongs.delete(control.name)
    },
    settle: (step) => {
      for (const [name, wrong] of wrongs) {
        if (wrong.step !== step) continue
        if (wrong.refused) wrong.left = true
        else wrongs.delete(name)
      }
    },
    drop: (step) => {
      for (const [name, wrong] of wrongs) if (wrong.step === step) wrongs.delete(name)
    },
  }
}
