// What is about to be ordered: the quantity of each proposal and whether it goes along. A quantity
// somebody typed stays theirs while the plan goes on, and while they look something up on another page; it
// is forgotten with the proposal.
import { reactive } from 'vue'
import { kept } from '../kept'
import type { ToOrder } from '../world/reads'

export interface Pick { quantity: number | null; take: boolean }
export type ProposalLine = ToOrder['lines'][number]

/** An order to one supplier as it stands; `missing` is what it lacks to go without freight. */
export interface BasketOrder { supplier: string; lines: { item: string; quantity: number; sum: number }[]; /** Ticked and without a quantity: it is asked for, not left out. */ empty: ProposalLine | undefined; goods: number; freight: number; total: number; missing: number }

const useChanged = kept(() => reactive<Record<string, Partial<Pick>>>({}))

export function useBasket() {
  const changed = useChanged()
  const pickOf = (line: ProposalLine): Pick => ({ quantity: changed[line.item]?.quantity === undefined ? line.quantity : changed[line.item]!.quantity!, take: changed[line.item]?.take ?? true })
  const set = (item: string, pick: Partial<Pick>): void => { changed[item] = { ...changed[item], ...pick } }
  const forget = (items: readonly string[]): void => { for (const item of items) delete changed[item] }

  /** What an order to this supplier comes to as it stands: freight falls away from a certain sum on. */
  function orderOf({ supplier, lines, freeFrom, fee }: ToOrder): BasketOrder {
    const taken = lines.flatMap((line) => {
      const { quantity, take } = pickOf(line)
      return take && quantity !== null && quantity > 0 ? [{ item: line.item, quantity, sum: Math.round(quantity * line.price * 100) / 100 }] : []
    })
    const empty = lines.find((line) => { const { quantity, take } = pickOf(line); return take && (quantity ?? 0) <= 0 })
    const goods = Math.round(taken.reduce((sum, line) => sum + line.sum, 0) * 100) / 100
    const freight = goods === 0 || goods >= freeFrom ? 0 : fee
    return { supplier, lines: taken, empty, goods, freight, total: Math.round((goods + freight) * 100) / 100, missing: Math.max(0, Math.round((freeFrom - goods) * 100) / 100) }
  }
  return { pickOf, set, forget, orderOf }
}
