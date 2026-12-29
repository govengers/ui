// What to say when a customer asks for an order: when it ships, what was agreed, and the one thing that
// is in the way. The same words in the quick look and on the page of the order.
import { computed, type ComputedRef, type MaybeRefOrGetter, toValue } from 'vue'
import { useI18n } from 'vue-i18n'
import { useWords } from '../words'
import type { ShownChainLine } from '../world/orderReads'
import type { SalesRow } from '../world/rows'
import { decisive } from './chain'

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
    const known = toValue(lines)
    if (known === undefined) return []
    const found = decisive(known, toValue(order).because)
    // Every part is here in time, or none of them alone is the reason: then it is the day the work was put on.
    if (found === undefined) return [t('erp.why.planned')]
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
    const { state, ships, promised, trucks, wanted, earliest, daysAfter, daysLate, closedAt } = toValue(order)
    const wasPromised = say('wasPromised', { day: promised ?? '' })
    // Of two deliveries the one that is late or packed is the one he asks about; the other one has a day of its own, or has left.
    const others = trucks.filter((truck) => !truck.gone && truck.promised !== promised).map((truck) => words.value.day(truck.ships))
    const left = trucks.length > 1 && trucks.some(({ gone }) => gone) ? say('oneLeft') : ''
    const rest = [others.length > 0 ? say('otherShips', { days: words.value.list(others) }) : '', left].filter(Boolean).join(' ')
    const asked = trucks.length > 1 ? `${say('partPromised', { day: promised ?? '', n: trucks.length })} ${rest}`.trim() : wasPromised
    const parts = trucks.filter(({ gone }) => !gone).map((truck) => words.value.day(truck.ships))
    if (state === 'draft') {
      const could = earliest === null ? [] : [`${words.value.say('erp.why.earliest', { day: earliest })}${daysAfter > 0 ? ` ${words.value.say('erp.why.after', {}, daysAfter)}.` : ''}`]
      return { lead: say('isDraft'), agreed: wanted === null ? '' : say('wasWanted', { day: wanted }), cause: could, tone: 'plain' }
    }
    if (state === 'shipped' || state === 'cancelled') {
      const onTime = state === 'shipped' && closedAt !== null && daysLate === 0
      return { lead: closedAt === null ? say(state === 'shipped' ? 'isShipped' : 'isCancelled') : say(onTime ? 'shippedOnTime' : state === 'shipped' ? 'shippedOn' : 'cancelledOn', { day: closedAt }), agreed: onTime ? '' : wasPromised, cause: [], tone: 'plain' }
    }
    if (state === 'ready') return { lead: say(others.length > 0 ? 'partReady' : 'isReady'), agreed: asked, cause: [], tone: 'success' }
    if (daysLate > 0) return { lead: say('shipsLate', { day: ships ?? '' }, daysLate), agreed: asked, cause: cause(), tone: 'danger' }
    return { lead: parts.length > 1 ? say('shipInParts', { days: words.value.list(parts) }) : say('shipsOnTime', { day: ships ?? '' }), agreed: parts.length > 1 ? '' : left, cause: [], tone: 'plain' }
  })
}
