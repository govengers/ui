// How long something waits, in words, and the one step that settles it. WatchDashboard draws the rows.
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveConnection } from '@/api/vue'
// In a project: import { calls, type Need } from '@/api/api'
import { calls, type Need } from '@/fake/api'
import { useAgentAction } from '../../ui/agent/registry'
import { dayOf, daysBetween } from '../../ui/dates'
import { formatNumber } from '../../ui/format'
import { errorText } from '../../ui/submit'
import { toast } from '../../ui/Toast/toast'
import { provideUndo, useUndo, type Undo } from '../../ui/undo'
import { confirmOrder, payOrders, retryJob, shipOrders } from './actions'

const minute = 60_000
const steps = [['day', 24 * 60 * minute], ['hour', 60 * minute], ['minute', minute]] as const

/** "66 days", "7 hours": one unit, never less than a minute. Hours are full ones; days go by the calendar, so that the
    number fits the date beside it and is the one the lists say. */
export function waited(since: string, locale: string, now: Date): string {
  const from = new Date(since)
  const span = Math.max(minute, now.getTime() - from.getTime())
  const [unit, length] = steps.find(([, length]) => span >= length) ?? steps[2]
  const count = unit === 'day' ? daysBetween(dayOf(from), dayOf(now)) : Math.floor(span / length)
  return formatNumber(count, locale, { style: 'unit', unit, unitDisplay: 'long' })
}

export interface Steps {
  /** The ids of the needs whose step is on its way. */
  running: ReadonlySet<string>
  take: (need: Need, name: string) => Promise<void>
}

/** Every step but one can be taken back; a job that runs again cannot. */
export function useSteps(): Steps {
  const { t } = useI18n()
  const connection = useLiveConnection()
  const running = reactive(new Set<string>())
  // The history of the application; where there is none this page brings one.
  let history: Undo
  try { history = useUndo() } catch { history = provideUndo() }

  const pay = (ids: string[]) => connection.value.call(calls.payOrders, {}, { ids })
  const ship = (ids: string[]) => connection.value.call(calls.shipOrders, {}, { ids })
  const confirm = (id: string) => connection.value.call(calls.confirmOrder, { id }, undefined)
  const retry = (id: string) => connection.value.call(calls.retryJob, { id }, undefined)

  async function take({ id, act, record, number }: Need, name: string): Promise<void> {
    if (running.has(id) || act === 'answer') return
    running.add(id)
    try {
      if (act === 'retry') {
        await retry(record)
        toast({ message: t('home.watch.done.retry', { name }) })
      } else {
        await history.change({
          text: t(`home.watch.done.${act}`, { number: number ?? name }),
          do: () => (act === 'pay' ? pay([record]) : act === 'ship' ? ship([record]) : confirm(record)),
          undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }),
        })
      }
    } catch (failure) {
      toast({ message: errorText(failure, t), variant: 'danger' })
    } finally {
      running.delete(id)
    }
  }

  const ids = (given: unknown): string[] => (Array.isArray(given) ? given.map(String) : [String(given)])
  useAgentAction(payOrders, (params) => pay(ids(params['ids'])))
  useAgentAction(shipOrders, (params) => ship(ids(params['ids'])))
  useAgentAction(confirmOrder, (params) => confirm(String(params['id'])))
  useAgentAction(retryJob, (params) => retry(String(params['id'])))
  return { running, take }
}
