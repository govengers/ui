// The way of an order as rows on one time axis: each step in the hall, before it the parts it still
// waits for, at the end the truck. Read from top to bottom it says why the date is the date.
import type { LaneItem, LaneRow } from '../../../../../ui/blocks/Lanes/lanes'
import { dayOf } from '../../../../../ui/dates'
import type { ShownChainLine, ShownMissing } from '../world/orderReads'
import type { Words } from '../words'

type Translate = (key: string, named?: Record<string, unknown>, plural?: number) => string
const dayIn = (date: string): string => dayOf(new Date(date))
const states = { done: 'done', running: 'running', paused: 'waiting', next: 'planned', open: 'planned' } as const

export interface ChainText { t: Translate; words: Words }

/** A part that is not all here: every delivery of it is a mark on its day, tied to the step that needs it. */
function partRow(part: ShownMissing, parent: string, late: boolean, { t, words }: ChainText): LaneRow {
  const marks = part.comes.map((each): LaneItem => ({
    id: `${parent} ${part.item} ${each.id} ${each.day}`, at: dayIn(each.day), early: true, label: `${each.id}, ${words.quantity(each.quantity, part.unit)}`, text: late ? each.id : `${words.quantity(each.quantity, part.unit)}, ${each.id}`,
    note: each.supplier ?? undefined, ...(late ? { problem: each.was === null ? t('erp.why.tooLate') : words.say('erp.why.was', { was: each.was }) } : {}),
  }))
  if (part.open > 0) marks.push({ id: `${parent} ${part.item} open`, at: dayIn(part.day), early: true, label: `${part.name}, ${words.quantity(part.open, part.unit)}`, text: t('erp.why.notOrdered'), problem: t('erp.why.notOrdered') })
  return { id: `${parent} ${part.item}`, parent, label: part.name, note: words.say('erp.why.short', { missing: String(part.missing), needed: String(part.needed) }), bars: marks }
}

/** The part that makes it late, if one does: the last to come of those a step waits for. */
export function decisive(lines: readonly ShownChainLine[]): { line: ShownChainLine; part: ShownMissing } | undefined {
  const late = [...lines].sort((left, right) => right.ships.localeCompare(left.ships)).find((line) => line.late > 0 && line.missing.length > 0)
  const part = late && [...late.missing].sort((left, right) => right.day.localeCompare(left.day))[0]
  return late && part && { line: late, part }
}

export function chainRows(lines: readonly ShownChainLine[], order: { promised: string | null; ships: string | null; daysLate: number }, text: ChainText): LaneRow[] {
  const { t, words } = text
  const cause = decisive(lines)
  const rows: LaneRow[] = []
  const last: string[] = []
  for (const [index, line] of lines.entries()) {
    const id = `line-${index}`
    const name = `${line.quantity} ${line.name}`
    if (line.steps.length === 0) {
      // Goods from stock have no way of their own: only what is missing of them comes on its day.
      if (line.missing.length === 0) continue
      const own = line.missing.map((part) => partRow(part, id, part === cause?.part, text))
      rows.push({ id, label: name, bars: own.flatMap((row) => row.bars) })
      last.push(...own.flatMap((row) => row.bars.map((bar) => bar.id)))
      continue
    }
    rows.push({ id, label: name, note: line.made ?? undefined, bars: [] })
    let before: string | undefined
    for (const step of line.steps) {
      const parts = line.missing.filter((part) => part.op === step.op).map((part) => partRow(part, id, part === cause?.part, text))
      rows.push(...parts)
      const own = `${line.made} ${step.op}`
      rows.push({
        id: own, parent: id, label: t(`erp.op.${step.op}`), note: step.state === 'running' || step.state === 'paused' ? t('erp.why.stepNote', { made: step.made, quantity: line.quantity }) : undefined,
        bars: [{
          id: `${own} bar`, label: t(`erp.op.${step.op}`), text: '', start: dayIn(step.day), end: dayIn(step.day), state: states[step.state], note: words.say('erp.why.hours', { hours: step.hours }),
          after: [...(before === undefined ? [] : [before]), ...parts.flatMap((row) => row.bars.map((bar) => bar.id))], ...(step.state === 'running' || step.state === 'paused' ? { progress: step.made / line.quantity } : {}),
        }],
      })
      before = `${own} bar`
    }
    if (before !== undefined) last.push(before)
  }
  if (order.ships !== null && order.promised !== null) {
    const late = order.daysLate > 0
    rows.push({
      id: 'truck', label: t('erp.why.truck'), icon: 'truck', bars: [
        ...(late ? [{ id: 'promised', label: t('erp.why.promised'), text: t('erp.why.promised'), at: dayIn(order.promised), state: 'skipped' as const }] : []),
        { id: 'ships', label: t('erp.why.ships'), text: late ? '' : t('erp.asPromised'), at: dayIn(order.ships), after: last, ...(late ? { problem: t('erp.daysLate', { n: order.daysLate }, order.daysLate) } : {}) },
      ],
    })
  }
  return rows
}
