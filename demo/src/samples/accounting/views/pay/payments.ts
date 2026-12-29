// What the visitor is about to pay: which bills are ticked, on which day each of them goes out, and
// what that leaves on the account. Nothing of it is in the books before it is ordered.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableSort } from '../../../../../../ui/Table/Table.vue'
import { useAddress } from '../../parts/address'
import { useWords } from '../../parts/words'
import { lowest, type CashDay, type Movement } from '../../rules/cash'
import { percentOf, sum } from '../../rules/money'
import { atReset, books, today } from '../../state/books'
import { cashWith, direct, horizon } from '../../state/cash'
import { paymentOf, supplierOf, toPay, unpaid } from '../../state/derived'

export interface Row { id: string; supplier: string; number: string; due: string; late: boolean; on: string; amount: number; saved: number; discount?: { until: string; amount: number } }

/** Every bill goes out until somebody changes a tick. From then on it is as they said, about the bills they saw: one that comes to them later is not paid because it is there. */
const said = ref<{ among: readonly string[]; ticked: readonly string[] }>()
/** Whether invoices are counted on the day they are due: somebody's own judgement, kept from visit to visit. */
export const counted = ref(true)
atReset(() => { said.value = undefined; counted.value = true })

export function usePayments() {
  const { t } = useI18n()
  const { month, date, money } = useWords()
  const at = useAddress('bills.pay', { sort: 'due', id: '' }, { key: 'id' })
  const sort = computed({
    get: (): TableSort => ({ key: at.sort.replace(/^-/, ''), direction: at.sort.startsWith('-') ? 'desc' : 'asc' }),
    set: ({ key, direction }: TableSort) => { at.sort = `${direction === 'desc' ? '-' : ''}${key}` },
  })
  const rows = computed((): Row[] => {
    const { key, direction } = sort.value
    const way = direction === 'desc' ? -1 : 1
    return toPay.value.map(({ row, late }): Row => {
      const { on, amount, saved } = paymentOf(row)
      return {
        id: row.id, supplier: supplierOf(row.supplier)?.name ?? row.supplier, number: row.no, due: row.due, late: late > 0, on, amount, saved,
        ...(row.discount && row.discount.until >= today() ? { discount: { until: row.discount.until, amount: percentOf(unpaid(row), row.discount.percent) } } : {}),
      }
    }).sort((a, b) => {
      const [one, other] = [a[key as 'due'] ?? '', b[key as 'due'] ?? '']
      return way * (typeof one === 'number' ? Number(one) - Number(other) : String(one).localeCompare(String(other), 'de')) || a.due.localeCompare(b.due) || a.id.localeCompare(b.id)
    })
  })
  const chosen = computed({
    get: () => {
      const all = rows.value.map(({ id }) => id)
      const { among, ticked } = said.value ?? { among: [], ticked: [] }
      // Of the bills it was said about none is left: the next ones begin anew.
      return all.some((id) => among.includes(id)) ? all.filter((id) => ticked.includes(id)) : all
    },
    set: (ids: readonly string[]) => { said.value = { among: rows.value.map(({ id }) => id), ticked: [...ids] } },
  })
  const payments = computed(() => rows.value.filter(({ id }) => chosen.value.includes(id)))
  const total = computed(() => sum(payments.value.map(({ amount }) => amount)))

  const days = computed(() => cashWith(payments.value.map(({ id, on, amount }): Movement => ({ date: on, of: id, amount: -amount }))))
  const lowestSure = computed(() => lowest(days.value, 'committed')!)
  const lowestHoped = computed(() => lowest(days.value, 'withInvoices')!)
  /** What a movement of the account is, in words. */
  const nameOf = (of: string): string => (of.startsWith('vat:') ? t(`accounting.pay.direct.what.${books.periods[of.slice(4)]?.state === 'filed' ? 'vat' : 'vatOpen'}`, { month: month(of.slice(4)) }) : t(`accounting.pay.direct.what.${of}`))
  /** Why the account is lowest on that day: wages and rent are most of a month. */
  const reason = ({ date: day, movements }: CashDay): string => (day === today() ? t('accounting.pay.cash.today')
    : movements.some(({ of }) => of === 'wages') ? t('accounting.pay.cash.on', { date: date(day), what: t('accounting.pay.cash.wages') }) : t('accounting.pay.cash.onDay', { date: date(day) }))
  /** The balance at the end of a day: where invoices are counted that come in on that very day, it says so. */
  const why = (day: CashDay, hoped: boolean): string => {
    const arrives = hoped ? sum(day.income.map(({ amount }) => amount)) : 0
    return arrives === 0 ? reason(day) : `${reason(day)}${t('accounting.pay.cash.arrives', { amount: money(arrives) })}`
  }
  /** What of it leaves today. */
  const todays = computed(() => sum(payments.value.filter(({ on }) => on <= today()).map(({ amount }) => amount)))

  return { at, sort, rows, chosen, payments, total, todays, days, lowestSure, lowestHoped, nameOf, why, direct, horizon }
}
export type Payments = ReturnType<typeof usePayments>
