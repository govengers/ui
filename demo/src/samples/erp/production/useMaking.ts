// What can be done with a production order, for the menus of the board, the list and the day view, and
// for the foot of an open order. Each step goes at once and has its way back.
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useCommands } from '../commands'
import type { Op } from '../data/model'
import { useWords } from '../words'
import type { ProductionRow, Step } from '../world/rows'
import { canMove } from './useHall'

export interface Asked { order: ProductionRow; op: Op }
export interface Making {
  release: (orders: readonly string[]) => Promise<boolean>
  /** `throw` for a caller that says a refusal itself. */
  move: (id: string, op: Op, day: string, onFailure?: 'throw') => Promise<boolean>
  /** The operation somebody wants on another day, for the dialog. */
  asked: Ref<Asked | undefined>
  /** What one step of an order allows: to go to another day, and the order to go out into the hall. The entry names the step it means. */
  menu: ComputedRef<(order: ProductionRow, op?: Op, releasable?: boolean) => MenuItem[]>
}

export function useMaking(): Making {
  const { t } = useI18n()
  const words = useWords()
  const send = useCommands()
  const asked = ref<Asked>()

  const release: Making['release'] = (orders) => send('releaseProduction', { body: { orders: orders.map((id) => ({ id })) }, count: orders.length })
  const move: Making['move'] = (id, op, day, onFailure) => send('moveOperation', { id, body: { op, day }, onFailure })
  /** The step that comes next, unless one is named. */
  const stepOf = (order: ProductionRow, op?: Op): Step | undefined => order.steps.find((step) => (op === undefined ? canMove(step) : step.op === op))

  const menu = computed(() => (order: ProductionRow, op?: Op, releasable = false): MenuItem[] => {
    const step = stepOf(order, op)
    const free = step !== undefined && canMove(step) ? step : undefined
    return [
      ...(releasable ? [{ label: t('erp.production.release'), icon: 'play' as const, action: 'releaseProduction', run: () => void release([order.id]) }] : []),
      ...(free ? [{ label: words.value.say('erp.production.moveOp', { op: free.op }), icon: 'calendar' as const, run: () => { asked.value = { order, op: free.op } } }] : []),
    ]
  })
  return { release, move, asked, menu }
}
