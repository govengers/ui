// refusal: why a step did not go through, and the sentence a person reads about it.

/** Why a control did not take it. */
export interface Refusal {
  why: 'disabled' | 'readOnly' | 'option' | 'unsupported' | 'unchanged' | 'invalid' | 'unanswered'
  /** The control by its label. */
  name: string
  /** The value it did not take. */
  value?: string | undefined
  /** What the page itself says about it. */
  hint?: string | undefined
}

/** Of a whole step: the control refused, it was never there to try, or trying it threw. */
export type Failure = Refusal | { why: 'missing' | 'own' | 'broke'; name: string }

const sentences: Record<Failure['why'], string> = {
  missing: 'ui.planFailed',
  own: 'ui.planOwn',
  broke: 'ui.planBroke',
  disabled: 'ui.planDisabled',
  readOnly: 'ui.planReadOnly',
  option: 'ui.planOption',
  unsupported: 'ui.planUnsupported',
  unchanged: 'ui.planUnchanged',
  invalid: 'ui.planInvalid',
  unanswered: 'ui.planUnanswered',
}

export function refusalText(failure: Failure, t: (key: string, named: Record<string, unknown>) => string): string {
  const { value = '', hint = '' } = failure as Partial<Refusal>
  return t(sentences[failure.why], { name: failure.name, value, hint })
}
