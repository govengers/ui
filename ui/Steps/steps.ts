// The steps of something that goes one way: a form in parts, the life of an order.

/** `failed`: it has to be looked at again. `skipped`: it was passed over. */
export type StepState = 'done' | 'current' | 'upcoming' | 'failed' | 'skipped'

export interface Step {
  key: string
  label: string
  state: StepState
  /** Under the name: when and by whom, what it is about. A line break stays one. */
  text?: string | undefined
  /** The current one when it says more than "here": in work, paid, on hold, cancelled. */
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | undefined
  /** One can go there now. */
  open?: boolean | undefined
}
