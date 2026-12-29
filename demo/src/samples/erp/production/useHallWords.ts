// What is said about an order in every view of production: what a step waits for, for whom it is, and
// when it leaves.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { itemOf } from '../data/catalogue'
import { useWords } from '../words'
import type { ProductionRow, Step } from '../world/rows'

export interface HallWords {
  /** What a step waits for, in a few words: "Lifting column, 650 mm comes 26 Jan"; `short` without its size, for a narrow list. */
  waits: ComputedRef<(step: Step, short?: boolean) => string | undefined>
  /** The step waits for nothing itself, but one before it does: "Not before 27 Jan". */
  held: ComputedRef<(step: Step) => string | undefined>
  /** For whom it is and until when. */
  whom: ComputedRef<(order: ProductionRow) => string>
  ships: ComputedRef<(order: Pick<ProductionRow, 'ships' | 'daysLate'>) => string>
}
export function useHallWords(): HallWords {
  const { t } = useI18n()
  const words = useWords()
  return {
    waits: computed(() => ({ waitsFor }, short = false) => {
      const last = [...waitsFor].sort((left, right) => right.until.localeCompare(left.until))[0]
      if (last === undefined) return undefined
      return words.value.say(waitsFor.length > 1 ? 'erp.production.comesMany' : 'erp.production.comes', { part: short ? itemOf(last.item).name.split(',')[0] : itemOf(last.item).name, day: last.until })
    }),
    held: computed(() => ({ waitsFor, state, planned, day }) => (state === 'done' || waitsFor.length > 0 || day <= planned ? undefined : words.value.say('erp.production.notBefore', { day }))),
    whom: computed(() => ({ customerName, promised }) => (customerName === null ? t('erp.production.forStock') : words.value.say('erp.production.forCustomer', { customer: customerName, day: promised ?? '' }))),
    ships: computed(() => ({ ships, daysLate }) => (daysLate > 0 ? words.value.say('erp.production.shipsLate', { day: ships }, daysLate) : words.value.say('erp.production.ships', { day: ships }))),
  }
}
