// What to say when a customer asks for an order: when it ships, what was agreed, and the one thing that
// is in the way. The same words in the quick look and on the page of the order.
import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { dayOf } from '../../../../../ui/dates'
import { useWords } from '../words'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import { decisive, trucksOf } from './chain'

export interface Answer {
  /** "Ships on 28 Jan, 7 days late." */
  lead: string
  /** What was agreed. */
  agreed: string
  /** "10 of 16 Lifting column, 650 mm are missing until 26 Jan.", and why. */
  cause: string[]
  tone: 'danger' | 'success' | 'plain'
}

export function useAnswer(order: MaybeRefOrGetter<SalesRow>, lines: MaybeRefOrGetter<readonly ShownChainLine[] | undefined>): ComputedRef<Answer> {
  const { t } = useI18n()
  const words = useWords()
  const say = (key: string, facts = {}, count?: number): string => words.value.say(`erp.order.${key}`, facts, count)
  const cause = (): string[] => {
    const found = decisive(toValue(lines) ?? [])
    if (found === undefined) return []
    const { part } = found
    const facts = { missing: String(part.missing), open: String(part.open), needed: String(part.needed), name: part.name, day: part.day }
    const late = [...part.comes].sort((left, right) => right.day.localeCompare(left.day))[0]
    if (part.open > 0 || late === undefined) return [words.value.say('erp.why.missingOpen', facts)]
    return [
      words.value.say('erp.why.missing', facts),
      ...(late.dock !== null ? [t('erp.why.atDock', { id: late.id, dock: late.dock })] : late.was !== null ? [words.value.say('erp.why.moved', { supplier: late.supplier ?? '', id: late.id, was: late.was })] : []),
    ]
  }
  return computed((): Answer => {
    const { state, ships, promised, wanted, earliest, daysAfter, daysLate, closedAt } = toValue(order)
    const wasPromised = say('wasPromised', { day: promised ?? '' })
    if (state === 'draft') {
      const could = earliest === null ? [] : [`${words.value.say('erp.why.earliest', { day: earliest })}${daysAfter > 0 ? ` ${words.value.say('erp.why.after', {}, daysAfter)}.` : ''}`]
      return { lead: say('isDraft'), agreed: wanted === null ? '' : say('wasWanted', { day: wanted }), cause: could, tone: 'plain' }
    }
    if (state === 'shipped' || state === 'cancelled') {
      const onTime = state === 'shipped' && closedAt !== null && promised !== null && dayOf(new Date(closedAt)) <= dayOf(new Date(promised))
      return { lead: closedAt === null ? say(state === 'shipped' ? 'isShipped' : 'isCancelled') : say(onTime ? 'shippedOnTime' : state === 'shipped' ? 'shippedOn' : 'cancelledOn', { day: closedAt }), agreed: onTime ? '' : wasPromised, cause: [], tone: 'plain' }
    }
    if (state === 'ready') return { lead: say('isReady'), agreed: wasPromised, cause: [], tone: 'success' }
    if (daysLate > 0) return { lead: say('shipsLate', { day: ships ?? '' }, daysLate), agreed: wasPromised, cause: cause(), tone: 'danger' }
    const parts = trucksOf(toValue(lines) ?? [], toValue(order)).map((truck) => words.value.day(truck.ships))
    return { lead: parts.length > 1 ? say('shipInParts', { days: words.value.list(parts) }) : say('shipsOnTime', { day: ships ?? '' }), agreed: '', cause: [], tone: 'plain' }
  })
}
