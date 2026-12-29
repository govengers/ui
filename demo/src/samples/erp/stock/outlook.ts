// How the next days look for an item, in the order of the legend: enough is plain, the rest stands out.
import type { CellState } from '../../../../../ui/CellGrid/CellGrid.vue'
import type { ItemRow } from '../world/rows'

/** A bench is made for its customer: that none of it is here is no shortage, and no stock that lasts. */
export const isMadeToOrder = ({ made, safety, inStock }: Pick<ItemRow, 'made' | 'safety' | 'inStock'>): boolean => made && safety === 0 && inStock === 0

export const outlookStates = (t: (key: string) => string): CellState[] => [
  { key: 'enough', label: t('erp.stock.outlook.enough') }, { key: 'low', label: t('erp.stock.outlook.low'), icon: 'clock', tone: 'warning' }, { key: 'short', label: t('erp.stock.outlook.short'), icon: 'triangle-exclamation-point', tone: 'danger' },
]
