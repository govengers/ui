// What an agent does with one case, step by step, by its way of working: the order is what a changed text
// changes, and where a test finds the reason.
import type { TestSet, Working } from '../model'
import type { Result } from './tests'

export type CaseStep = 'readBooking' | 'lookLater' | 'workOut' | 'pay' | 'nothing' | 'ask' | 'readInvoice' | 'compare' | 'release' | 'search' | 'answer' | 'refer'
export function stepsOn(measure: TestSet['measure'], { habit }: Pick<Working, 'habit'>, { asked, amount }: Result): CaseStep[] {
  if (measure === 'released') return ['readInvoice', 'compare', asked ? 'ask' : 'release']
  if (measure === 'section') return ['search', asked ? 'refer' : 'answer']
  const end = asked ? 'ask' : amount === 0 ? 'nothing' : 'pay'
  return habit === 'pays' ? ['readBooking', 'workOut', end, 'lookLater'] : ['readBooking', 'lookLater', 'workOut', end]
}
/** Looked after it had paid: the step that came too late. */
export const lateAt = (steps: readonly CaseStep[]): number => { const at = steps.indexOf('lookLater'); return at > steps.indexOf('pay') && steps.includes('pay') ? at : -1 }
