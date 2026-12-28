// How the next days look for an item, in the order of the legend: enough is plain, the rest stands out.
import type { CellState } from '../../../../../ui/CellGrid/CellGrid.vue'

export const outlookStates = (t: (key: string) => string): CellState[] => [
  { key: 'enough', label: t('erp.stock.outlook.enough') }, { key: 'low', label: t('erp.stock.outlook.low'), icon: 'clock', tone: 'warning' }, { key: 'short', label: t('erp.stock.outlook.short'), icon: 'triangle-exclamation-point', tone: 'danger' },
]
