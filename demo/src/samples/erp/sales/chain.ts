// The way of an order as rows on one time axis: each step in the hall, before it the parts it still
// waits for, at the end the truck. Read from top to bottom it says why the date is the date.
import type { LaneItem, LaneRow } from '../../../../../ui/blocks/Lanes/lanes'
import { dayOf } from '../../../../../ui/dates'
import type { ShownChainLine, ShownMissing } from '../world/orderReads'
import type { Words } from '../words'
import type { SalesRow } from '../world/rows'

type Translate = (key: string, named?: Record<string, unknown>, plural?: number) => string
const dayIn = (date: string): string => dayOf(new Date(date))
const states = { done: 'done', running: 'running', paused: 'waiting', next: 'planned', open: 'planned' } as const

export interface ChainText { t: Translate; words: Words }

/** A part that is not all here: every delivery of it is a mark on its day, tied to the step that needs it. `late`: this
    part makes the order late, and of its deliveries it is the last one, or what nobody has ordered yet. */
function partRow(part: ShownMissing, parent: string, late: boolean, { t, words }: ChainText): LaneRow {
  const marks = part.comes.map((each): LaneItem => {
    const decides = late && part.open === 0 && each.day === part.day
    return {
      id: `${parent} ${part.item} ${each.id} ${each.day}`, at: dayIn(each.day), early: true, label: `${each.id}, ${words.quantity(each.quantity, part.unit)}`, text: decides ? each.id : `${words.quantity(each.quantity, part.unit)}, ${each.id}`,
      note: each.supplier ?? undefined, ...(decides ? { problem: each.was === null ? t('erp.why.tooLate') : words.say('erp.why.was', { was: each.was }) } : {}),
    }
  })
  if (part.open > 0) marks.push({ id: `${parent} ${part.item} open`, at: dayIn(part.day), early: true, label: `${part.name}, ${words.quantity(part.open, part.unit)}`, text: late || part.comes.some((each) => each.day === part.day) ? '' : t('erp.why.notOrdered'), ...(late ? { problem: t('erp.why.notOrdered') } : {}) })
  return { id: `${parent} ${part.item}`, parent, label: part.name, note: words.say('erp.why.short', { missing: String(part.missing), needed: String(part.needed) }), bars: marks }
}

/** The part that makes it late, if one does: of the line that is late the most the last to come of those that are reason enough (`because`, as the plan has it). */
export function decisive(lines: readonly ShownChainLine[], because: SalesRow['because']): { line: ShownChainLine; part: ShownMissing } | undefined {
  const reasons = (line: ShownChainLine): ShownMissing[] => line.missing.filter(({ item }) => because.some((each) => each.item === item))
  const late = [...lines].sort((left, right) => right.late - left.late || right.ships.localeCompare(left.ships)).find((line) => line.late > 0 && reasons(line).length > 0)
  const part = late && reasons(late).sort((left, right) => right.day.localeCompare(left.day))[0]
  return late && part && { line: late, part }
}

/** What is more than a day's work has several production orders: then each line begins with which one it is. */
export const headOf = ({ item, made, name, quantity }: ShownChainLine, lines: readonly ShownChainLine[]): string => [...(made !== null && lines.filter((line) => line.item === item).length > 1 ? [made] : []), `${quantity} ${name}`].join(', ')

/** The rows of more than two production orders are a long way down: at first only the one that decides the date is open. */
export function closedAtFirst(lines: readonly ShownChainLine[], because: SalesRow['because']): string[] {
  const ways = lines.filter((line) => line.steps.length > 0)
  if (ways.length < 3) return []
  const open = decisive(lines, because)?.line ?? ways.reduce((last, line) => (line.ships > last.ships ? line : last))
  return ways.filter((line) => line !== open).map((line) => `line-${lines.indexOf(line)}`)
}

type Order = Pick<SalesRow, 'promised' | 'ships' | 'daysLate' | 'because'>
export interface Truck { ships: string; promised: string; late: number; /** Places in `lines` of what is on it. */ lines: number[] }
/** One truck takes all of an order; of one that was split each part has its own day. */
export function trucksOf(lines: readonly ShownChainLine[], order: Order): Truck[] {
  if (order.ships === null || order.promised === null) return []
  const parts = [...new Set(lines.flatMap(({ promised }) => promised ?? []))].sort()
  if (parts.length < 2) return [{ ships: order.ships, promised: order.promised, late: order.daysLate, lines: lines.map((_, index) => index) }]
  return parts.map((promised): Truck => {
    const own = lines.map((_, index) => index).filter((index) => lines[index]!.promised === promised)
    return { promised, lines: own, late: Math.max(0, ...own.map((index) => lines[index]!.late)), ships: own.reduce((last, index) => (lines[index]!.ships > last ? lines[index]!.ships : last), promised) }
  })
}

export function chainRows(lines: readonly ShownChainLine[], order: Order, text: ChainText): LaneRow[] {
  const { t, words } = text
  const cause = decisive(lines, order.because)
  const rows: LaneRow[] = []
  /** What has to be done before a line can be loaded. */
  const last = lines.map((): string[] => [])
  for (const [index, line] of lines.entries()) {
    const id = `line-${index}`
    const name = headOf(line, lines)
    if (line.steps.length === 0) {
      // Goods from stock have no way of their own: only what is missing of them comes on its day.
      if (line.missing.length === 0) continue
      const own = line.missing.map((part) => partRow(part, id, part === cause?.part, text))
      rows.push({ id, label: name, bars: own.flatMap((row) => row.bars) })
      last[index] = own.flatMap((row) => row.bars.map((bar) => bar.id))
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
    if (before !== undefined) last[index] = [before]
  }
  for (const [index, { ships, promised, late, lines: loaded }] of trucksOf(lines, order).entries()) {
    const days = late > 0 ? t('erp.daysLate', { n: late }, late) : ''
    rows.push({
      id: `truck-${index}`, label: t('erp.why.truck'), icon: 'truck', bars: [
        ...(late > 0 ? [{ id: `promised-${index}`, label: t('erp.why.promised'), text: t('erp.why.promised'), at: dayIn(promised) }] : []),
        { id: `ships-${index}`, label: t('erp.why.ships'), text: late > 0 ? '' : t('erp.asPromised'), at: dayIn(ships), after: loaded.flatMap((line) => last[line] ?? []), ...(late > 0 ? { problem: days } : {}) },
      ],
    })
  }
  return rows
}
