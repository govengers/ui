// The hall as the board and the day view draw it: every operation of every order at its work centre and
// on its day, and what leaves the house, with the words for what is wrong with it.
import { computed, watch, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive, useLiveList, useLiveStatus } from '@/api/vue'
import type { LaneBar, LaneMove, LaneRow } from '../../../../../ui/blocks/Lanes/lanes'
import { dayOf, plus, type Day } from '../../../../../ui/dates'
import { formatNumber } from '../../../../../ui/format'
import { now } from '../../../../../ui/now'
import { centres } from '../data/catalogue'
import type { Op } from '../data/model'
import { makingMarks } from '../marks'
import { latestFor } from '../rules/hall'
import { useWords } from '../words'
import { live } from '../world'
import type { Board, Leaving } from '../world/hall'
import type { ProductionRow, Step } from '../world/rows'
import { useHallWords, type HallWords } from './useHallWords'

/** A date of the server as the day it is here. */
export const onDay = (date: string): Day => dayOf(new Date(date))
const opOf = (bar: string): Op => bar.split(':')[1] as Op
export const orderOf = (bar: string): string => bar.split(':')[0]!
/** Seen from afar all numbers begin the same. */
const digitsOf = (id: string): string => id.replace(/^\D+/, '')
/** What a step takes of its day: nothing of a day to come when it was made ahead of it. */
export const hoursOn = ({ state, planned, hours }: Step): number => (state === 'done' && onDay(planned) > dayOf(now()) ? 0 : hours)
/** Nobody has begun with it: what runs and what is done stays where it is. */
export const canMove = ({ state, made }: Step): boolean => made === 0 && (state === 'open' || state === 'next')

export interface Hall extends HallWords {
  board: ComputedRef<Board | undefined>
  orders: ComputedRef<readonly ProductionRow[]>
  loading: ComputedRef<boolean>
  failed: ComputedRef<boolean>
  /** Nothing can be changed: the plan on the screen is an old one, or there is no line to the server. */
  locked: ComputedRef<boolean>
  retry: () => void
  rows: ComputedRef<LaneRow[]>
  /** The first day of the board: today. */
  from: ComputedRef<Day>
  /** The last day of the board: what is planned, and twelve working days at least. */
  until: ComputedRef<Day>
  /** Why a bar may not stand there; the server would say the same. */
  refuse: (move: LaneMove) => string | undefined
  /** A bar's order and operation, and the day it goes to, as the command takes them. */
  target: (move: LaneMove) => { id: string; op: Op; day: string }
}

export function useHall(): Hall {
  const { t, locale } = useI18n()
  const words = useWords()
  const read = useLive(live.board)
  const list = useLiveList(live.production, { limit: 100, sort: ['starts'], mode: 'cursor' })
  // All orders or none: one that is missing in a row would be missing in its sum, too.
  watch(list.hasMore, (more) => { if (more) list.loadMore() }, { immediate: true })
  const status = useLiveStatus()
  const board = computed(() => read.data.value)
  const orders = computed(() => list.items.value)
  const byId = computed(() => new Map(orders.value.map((order) => [order.id, order])))
  const loading = computed(() => board.value === undefined || list.loading.value || list.hasMore.value)
  const failed = computed(() => read.error.value !== undefined || list.error.value !== undefined)

  const { waits, held, whom, ships } = useHallWords()
  const n = (value: number): string => formatNumber(value, locale.value)

  function barOf(order: ProductionRow, step: Step, index: number): LaneBar {
    const wait = step.state === 'done' ? undefined : waits.value(step)
    const later = held.value(step)
    const day = onDay(step.planned)
    return {
      id: `${order.id}:${step.op}`, label: `${order.id}, ${order.quantity} ${order.name}`, text: order.id, brief: digitsOf(order.id), detail: `${order.quantity} ${order.product}`, start: day, end: day,
      load: hoursOn(step), series: order.id,
      // What is late, or waits for its parts, has no days to spare, whatever its planned day says.
      ...(order.daysLate > 0 || order.waitsFor.length > 0 ? { spare: false as const } : {}),
      after: index === 0 ? [] : [`${order.id}:${order.steps[index - 1]!.op}`],
      state: step.state === 'done' || step.state === 'running' || step.state === 'paused' ? step.state : wait === undefined ? 'planned' : 'waiting',
      ...(step.state === 'running' || step.state === 'paused' || (step.state === 'next' && step.made > 0) ? { progress: step.made / order.quantity } : {}),
      // Red is for a customer who waits; what only waits for its parts is orange, with the same words on its card.
      // What comes after it has the sign alone: the cause has the colour, and there is one of it.
      ...(wait === undefined ? later === undefined ? {} : { note: later, icon: makingMarks.waits.icon } : order.daysLate > 0 ? { problem: wait } : { note: wait, icon: makingMarks.waits.icon }),
    }
  }
  function leavingOf({ id, customer, short, day, ships: shipped, late, ready, made }: Leaving): LaneBar {
    const date = onDay(day)
    return {
      id: `${id}:${date}`, label: t('erp.production.leaves', { order: id, customer }), text: id, brief: digitsOf(id), detail: short, start: date, end: date, after: made.map((order) => `${order}:pack`),
      ...(made.length === 1 ? { series: made[0] } : {}), state: ready ? 'done' : undefined, fixed: t('erp.production.promisedTo', { customer }),
      ...(late > 0 ? { problem: t('erp.production.late', { n: late }, late), note: words.value.say('erp.production.ships', { day: shipped }) } : {}),
    }
  }
  // The hall is known before its orders are: the rows stand while the bars are read.
  const rows = computed((): LaneRow[] => [
    ...centres.map(({ op, hours }): LaneRow => ({
      id: op, label: t(`erp.op.${op}`), note: t('erp.production.aDay', { n: hours }), capacity: hours,
      foreseen: (board.value?.crowded ?? []).filter((each) => each.op === op).map((each) => ({ at: onDay(each.day), text: t('erp.production.laterHours', { n: n(each.hours) }), label: t('erp.production.laterAll', { hours: n(each.hours), capacity: n(each.capacity) }) })),
      bars: loading.value ? [] : orders.value.flatMap((order) => order.steps.flatMap((step, index) => (step.op === op ? [barOf(order, step, index)] : []))),
    })),
    { id: 'dispatch', label: t('erp.production.dispatch'), note: t('erp.production.dispatchNote'), fixed: true, bars: loading.value ? [] : board.value!.promises.map(leavingOf) },
  ])
  const from = computed(() => (board.value === undefined ? dayOf(now()) : onDay(board.value.days[0]!)))
  const until = computed(() => {
    if (board.value === undefined) return plus(from.value, { days: 15 })
    const last = rows.value.flatMap(({ bars }) => bars.map((bar) => ('end' in bar ? String(bar.end) : ''))).sort().at(-1) ?? ''
    const least = onDay(board.value.days[11]!)
    return last > least ? last : least
  })

  const dateOn = (day: Day): string => board.value!.days.find((each) => onDay(each) === day) ?? new Date(`${day}T12:00`).toISOString()
  function target({ id, shifts: [shift] }: LaneMove): { id: string; op: Op; day: string } {
    return { id: orderOf(id), op: opOf(id), day: dateOn(String(shift.start)) }
  }
  function refuse(move: LaneMove): string | undefined {
    const { id, op, day } = target(move)
    const order = byId.value.get(id)
    const days = board.value!.days.map(onDay)
    if (order === undefined) return undefined
    if (onDay(day) <= days[0]!) return words.value.say('erp.refused.today', { op })
    // The plan keeps the steps of an order in their order, whoever moves one of them.
    if (move.alone && move.conflicts.some((each) => each.after === move.id && orderOf(each.id) === id)) return t('erp.refused.goesAlong')
    // The server says the same: behind the last day of the plan nobody would see that a day is too full.
    const latest = board.value!.days[latestFor(op)]!
    if (onDay(day) > onDay(latest)) return words.value.say('erp.refused.tooFar', { op, day: latest })
    const steps = order.steps
    const before = steps[steps.findIndex((step) => step.op === op) - 1]
    if (before === undefined || before.state === 'done' || onDay(before.planned) < onDay(day)) return undefined
    const next = board.value!.days[days.indexOf(onDay(before.planned)) + 1] ?? before.planned
    return words.value.say('erp.refused.before', { order: id, op, before: before.op, until: before.planned, day: next })
  }

  return {
    board, orders, rows, from, until, waits, held, whom, ships, refuse, target,
    failed, locked: computed(() => failed.value || status.value === 'reconnecting'), loading: computed(() => !failed.value && loading.value),
    retry: () => { read.retry(); list.retry() },
  }
}
