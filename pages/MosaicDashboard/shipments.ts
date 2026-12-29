// The work of the day, for the tile that leads: its sentence, its rows and the act itself. ToShip.vue shows it
// as rows on the chrome, ToShipPlaces.vue as pictures of the places, ToShipNext.vue one at a time.
import { computed, ref, watch, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import { useLiveConnection, type LiveList } from '@/api/vue'
// In a project: import { calls, type Order, type OrdersListQuery } from '@/api/api'
import { calls, type Order, type OrdersListQuery } from '@/fake/api'
import { dayOf } from '../../ui/dates'
import { dueIn } from '../../ui/due'
import { formatCountry, formatCurrency, formatNumber } from '../../ui/format'
import { useNow } from '../../ui/now'
import { useUndo } from '../../ui/undo'
import type { Sentence } from './Says.vue'

export interface ToShipProps {
  /** Paid orders, the one that has waited longest first. */
  orders: LiveList<OrdersListQuery, Order>
  /** No order was ever placed. */
  blank: boolean
}
export interface Shipment {
  id: string
  customerId: string
  title: string
  /** The street, none where nobody has written it down yet, and the town with its country. */
  street: string
  place: string
  to: string
  number: string
  text: string
  end: string
  /** The address of a picture of the place it goes to; null for none. */
  picture: string | null
}

export function useToShip(props: ToShipProps): { to: RouteLocationRaw; total: ComputedRef<number | undefined>; items: ComputedRef<Shipment[]>; sentence: ComputedRef<Sentence>; shipping: Ref<string[]>; ship: (order: { id: string; number: string }) => Promise<boolean> } {
  const { t, locale } = useI18n()
  const connection = useLiveConnection()
  const { change } = useUndo()
  const minute = useNow()

  const to = { path: '/orders', query: { tab: 'paid' } }
  const total = computed(() => props.orders.total.value)
  /** "today", "3 days ago", after a week the date. */
  const when = (at: string | null): string => (at ? dueIn(dayOf(new Date(at)), locale.value, minute.value).text : '')
  const items = computed(() => props.orders.items.value.map((order) => ({
    id: order.id, customerId: order.customerId, title: order.customerName, street: order.goesTo.street, place: [`${order.goesTo.postalCode} ${order.goesTo.city}`.trim(), formatCountry(order.goesTo.country, locale.value)].filter(Boolean).join(', '), to: `/orders/${order.id}`, number: order.number, picture: order.customerPicture,
    text: t('home.mosaic.toShip.row', { number: order.number, when: when(order.paidAt) }), end: formatCurrency(order.total, locale.value, order.currency),
  })))
  const sentence = computed<Sentence>(() => {
    if (total.value === undefined) return { says: t('home.mosaic.toShip.list'), to }
    if (total.value === 0) return props.blank
      ? { says: t('home.mosaic.toShip.noOrders'), rest: t('home.mosaic.toShip.noOrdersRest') }
      : { says: t('home.mosaic.toShip.none'), rest: t('home.mosaic.toShip.noneRest') }
    const first = props.orders.items.value[0]
    return { says: t('home.mosaic.toShip.says', { count: formatNumber(total.value, locale.value) }, total.value), rest: first && t('home.mosaic.toShip.since', { when: when(first.paidAt) }), to }
  })

  const shipping = ref<string[]>([])
  /** Whether it went through. */
  async function ship({ id, number }: { id: string; number: string }): Promise<boolean> {
    if (shipping.value.includes(id)) return false
    shipping.value.push(id)
    const done = await change({
      text: t('home.mosaic.toShip.shipped', { number }),
      do: () => connection.value.call(calls.shipOrders, {}, { ids: [id] }),
      // The demo's server keeps the rows as they were. In a project: the call that takes it back.
      undo: ({ undo }) => connection.value.call(calls.undo, {}, { undo }),
    })
    shipping.value = shipping.value.filter((other) => other !== id)
    return done
  }
  return { to, total, items, sentence, shipping, ship }
}

/** What was shipped goes, and the next Ship comes under the pointer: the second half of a double click was not meant for it.
    Bind it with `@click.capture`; `first` says which one has the Button now. */
export function useSecondClick(first: () => string | undefined): (event: MouseEvent) => void {
  let changed = Number.NEGATIVE_INFINITY
  watch(first, () => { changed = performance.now() }, { flush: 'sync' })
  return (event) => {
    if (event.detail < 2 || performance.now() - changed > 400) return
    event.preventDefault()
    event.stopPropagation()
  }
}
