// refusal: why a step did not go through, and the sentence a person reads about it.

/** Why a control did not take it. */
export interface Refusal {
  why: 'disabled' | 'readOnly' | 'option' | 'unsupported' | 'unchanged' | 'invalid' | 'unanswered' | 'still'
  /** The control by its label. */
  name: string
  /** The value it did not take. */
  value?: string | undefined
  /** What the page itself says about it. */
  hint?: string | undefined
  /** It stands beside the control already, in its form or its dialog. */
  beside?: boolean | undefined
}

/** Of a whole step: the control refused, it was never there to try, another one stands there than the person was asked about, or trying it threw. */
export type Failure = Refusal | { why: 'missing' | 'own' | 'moved' | 'broke'; name: string }

const sentences: Record<Failure['why'], string> = {
  missing: 'ui.planFailed',
  own: 'ui.planOwn',
  moved: 'ui.planMoved',
  broke: 'ui.planBroke',
  disabled: 'ui.planDisabled',
  readOnly: 'ui.planReadOnly',
  option: 'ui.planOption',
  unsupported: 'ui.planUnsupported',
  unchanged: 'ui.planUnchanged',
  invalid: 'ui.planInvalid',
  unanswered: 'ui.planUnanswered',
  still: 'ui.planStill',
}

export function refusalText(failure: Failure, t: (key: string, named: Record<string, unknown>) => string): string {
  const { value = '', hint = '' } = failure as Partial<Refusal>
  return t(failure.why === 'unchanged' && value === '' ? 'ui.planNotEmptied' : sentences[failure.why], { name: failure.name, value, hint })
}
