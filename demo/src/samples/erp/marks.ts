// One state, one word, one tone, one icon, on every view. Red: a customer gets something late.
// Orange: something waits. Blue: in progress. The normal case has no tone and is plain text.
import type { IconName } from '../../../../ui/Icon/icons'
import type { PurchaseStatus } from './data/model'
import type { SalesState } from './rules/plan'
import type { Group } from './rules/shortages'
import type { MakingState } from './world/rows'

export type Tone = 'danger' | 'warning' | 'accent' | 'success' | 'neutral'
export interface Mark { tone: Tone; icon: IconName; /** The key of its word. */ word: string }

export const groupMarks: Readonly<Record<Group, Mark>> = {
  late: { tone: 'danger', icon: 'triangle-exclamation-point', word: 'erp.shortages.group.late' },
  waits: { tone: 'warning', icon: 'clock', word: 'erp.shortages.group.waits' },
  soon: { tone: 'neutral', icon: 'shopping-cart', word: 'erp.shortages.group.soon' },
}
export const salesMarks: Readonly<Record<SalesState, Mark>> = {
  draft: { tone: 'neutral', icon: 'pencil', word: 'erp.sales.draft' },
  planned: { tone: 'neutral', icon: 'calendar', word: 'erp.sales.planned' },
  inProduction: { tone: 'accent', icon: 'factory', word: 'erp.sales.inProduction' },
  ready: { tone: 'success', icon: 'package', word: 'erp.sales.ready' },
  late: { tone: 'danger', icon: 'triangle-exclamation-point', word: 'erp.sales.late' },
  shipped: { tone: 'neutral', icon: 'truck', word: 'erp.sales.shipped' },
  cancelled: { tone: 'neutral', icon: 'ban', word: 'erp.sales.cancelled' },
}
export const makingMarks: Readonly<Record<MakingState, Mark>> = {
  planned: { tone: 'neutral', icon: 'calendar', word: 'erp.making.planned' },
  released: { tone: 'neutral', icon: 'play', word: 'erp.making.released' },
  running: { tone: 'accent', icon: 'factory', word: 'erp.making.running' },
  paused: { tone: 'warning', icon: 'pause', word: 'erp.making.paused' },
  waits: { tone: 'warning', icon: 'clock', word: 'erp.making.waits' },
  finished: { tone: 'neutral', icon: 'check', word: 'erp.making.finished' },
}
export const purchaseMarks: Readonly<Record<PurchaseStatus, Mark>> = {
  approval: { tone: 'warning', icon: 'clock', word: 'erp.purchase.approval' },
  ordered: { tone: 'neutral', icon: 'shopping-cart', word: 'erp.purchase.ordered' },
  arrived: { tone: 'accent', icon: 'truck', word: 'erp.purchase.arrived' },
  received: { tone: 'neutral', icon: 'check', word: 'erp.purchase.received' },
  returned: { tone: 'neutral', icon: 'reply', word: 'erp.purchase.returned' },
}
