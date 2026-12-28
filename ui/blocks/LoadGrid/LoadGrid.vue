<script setup lang="ts">
// LoadGrid: who has how much to do when. Rows by periods, each cell a strip to one scale: a thing is as long
// as the time it takes, a line says what fits, and what goes beyond it is seen and said. Things move between
// rows and periods with the mouse, a finger, the keys or a small dialog. What stands where is in load.ts.
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import EmptyState from '../../EmptyState/EmptyState.vue'
import Icon from '../../Icon/Icon.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { useDrag, type StepKey } from '../../drag'
import { formatNumber } from '../../format'
import { errorText } from '../../submit'
import { claim, focusVisible, release, tooltipDelay } from '../../Tooltip/tooltip'
import { loadKey } from './context'
import LoadCard from './LoadCard.vue'
import LoadCell from './LoadCell.vue'
import LoadPiece from './LoadPiece.vue'
import LoadPlan from './LoadPlan.vue'
import { capacityOf, cellKey, cellsOf, isHeld, placeOf, reachOf, samePlace, stepped, stopsOf, sumOf, unplanned, walk, type LoadItem, type LoadMove, type LoadPeriod, type LoadPlace, type LoadRow } from './load'

const props = defineProps<{
  rows: readonly LoadRow[]
  periods: readonly LoadPeriod[]
  items: readonly LoadItem[]
  /** What it is, for a screen reader: "Work of the team". */
  label: string
  /** What the rows are: "Person", "Machine". */
  heading?: string | undefined
  /** Behind an amount: "d", "h". */
  unit?: string | undefined
  /** An amount as text; default the figures of the language. */
  format?: ((amount: number) => string) | undefined
  /** Saves a move; a promise is waited for, a rejection puts it back. Without it nothing moves. */
  move?: ((move: LoadMove) => unknown) | undefined
  /** Why this may not be, in a sentence for the person; undefined when it may. */
  refuse?: ((move: LoadMove) => string | undefined) | undefined
  /** What is not planned yet stands under the rows, and things can be put back there. */
  tray?: boolean | undefined
  /** Moves somebody or something proposes: drawn, not made. */
  suggested?: readonly LoadMove[] | undefined
  /** The id of the thing that is open beside it. */
  selected?: string | undefined
  /** Only these things stand out. */
  marked?: readonly string[] | undefined
  /** A CSS length: the rows scroll in it, the head stays. */
  height?: string | undefined
  loading?: boolean | undefined
  error?: string | undefined
}>()
/** On a phone: the key of the one period that is seen. */
const period = defineModel<string | undefined>('period')
const emit = defineEmits<{
  open: [item: LoadItem]
  openRow: [row: LoadRow]
  /** While something is in the hand, what would happen; undefined when it is put down. */
  preview: [move: LoadMove | undefined]
  /** A row's id, or none for all of it. */
  retry: [row?: string]
}>()
const slots = defineSlots<{
  /** The name of a row: a person with a picture. */
  label?: (props: { row: LoadRow }) => unknown
  /** More on the card of a thing. */
  note?: (props: { item: LoadItem }) => unknown
  empty?: () => unknown
}>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const listens = (name: string): boolean => getCurrentInstance()?.vnode.props?.[name] !== undefined
const opens = listens('onOpen')
const opensRows = listens('onOpenRow')
const say = (amount: number, unit = false): string => {
  const text = props.format?.(amount) ?? formatNumber(amount, locale.value)
  return unit && props.unit ? `${text}\u00a0${props.unit}` : text
}

// ---- What stands where ----

/** Moves on their way to the server: drawn as if they were done. */
const sent = shallowRef<ReadonlyMap<string, LoadPlace | null>>(new Map())
const items = computed(() => (sent.value.size === 0 ? props.items : props.items.map((item) => {
  const to = sent.value.get(item.id)
  return to === undefined ? item : { ...item, row: to?.row ?? null, period: to?.period ?? null }
})))
const itemOf = computed(() => new Map(items.value.map((item) => [item.id, item])))
const movable = (item: LoadItem): boolean => props.move !== undefined && !isHeld(item)
/** Under the rows stands what is not planned; as a place of a drag it is a row without a name. */
const outside: LoadPlace = { row: '', period: '' }
const toPlace = (spot: LoadPlace): LoadPlace | null => (spot.row === '' ? null : spot)

const drag = useDrag<LoadPlace>({
  from: (id) => {
    const item = itemOf.value.get(id)
    return item && movable(item) ? placeOf(item) ?? outside : undefined
  },
  at: placeAt,
  step: (key: StepKey, { spot }) => {
    if (!spot) return undefined
    const flipped = rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[key as string] ?? key : key
    const to = stepped(toPlace(spot), flipped, { rows: ordered.value, periods: props.periods, tray: props.tray === true })
    return to === undefined ? undefined : to ?? outside
  },
  drop: ({ ids: [id], spot }) => commit(id, toPlace(spot)),
  name: ([id]) => itemOf.value.get(id!)?.label ?? '',
  where: (spot, [id]) => told(id!, toPlace(spot)),
})
const draft = computed((): LoadMove | undefined => {
  const lift = drag.lift.value
  const item = lift && itemOf.value.get(lift.ids[0])
  if (!lift || !item) return undefined
  const from = placeOf(item)
  return { id: item.id, from, to: lift.moved ? (lift.spot ? toPlace(lift.spot) : from) : from }
})
watch(draft, (now) => emit('preview', now))
const refused = computed(() => (draft.value && !samePlace(draft.value.from, draft.value.to) ? props.refuse?.(draft.value) : undefined))
/** What is not made yet: what is in the hand, else what is proposed. */
const moves = computed(() => (draft.value ? (samePlace(draft.value.from, draft.value.to) ? [] : [draft.value]) : props.suggested ?? []))

const groups = computed(() => {
  const found = new Map<string | undefined, LoadRow[]>()
  for (const row of props.rows) found.set(row.group, [...(found.get(row.group) ?? []), row])
  return [...found].map(([name, rows]) => ({ name, rows }))
})
const ordered = computed(() => groups.value.flatMap(({ rows }) => rows))
const base = computed(() => cellsOf({ rows: props.rows, periods: props.periods, items: items.value }))
/** Only the cells a move takes from or puts into are new ones: a step of a drag draws two, not all. */
const cells = computed(() => {
  if (moves.value.length === 0) return base.value
  const moved = cellsOf({ rows: props.rows, periods: props.periods, items: items.value, moves: moves.value })
  const now = new Map(base.value)
  for (const { from, to } of moves.value) for (const place of [from, to]) {
    const key = place && cellKey(place.row, place.period)
    if (key && moved.has(key)) now.set(key, moved.get(key)!)
  }
  return now
})
const reach = computed(() => reachOf(base.value.values()))
/** What stands under the rows. */
const loose = computed(() => (props.tray ? unplanned(items.value, moves.value) : []))
/** In the hand by the pointer and taken from here: its button has to stay where it is. */
const leftTray = computed(() => (draft.value?.from === null && draft.value.to !== null && drag.lift.value?.by === 'pointer' ? itemOf.value.get(draft.value.id) : undefined))
const total = (key: string): string => {
  const { load, capacity } = sumOf(cells.value.values(), (cell) => cell.period === key)
  return t('ui.amountOf', { value: say(load), limit: say(capacity, true) })
}

// ---- One period at a time where there is no room for more ----

const narrow = ref(false)
/** Px the root is wide. */
const width = ref(0)
let observer: ResizeObserver | undefined
function look(): void {
  width.value = root.value?.clientWidth ?? 0
  if (width.value > 0) narrow.value = width.value < 640
}
/** With many periods the sum goes over its strip, so that the strip keeps a length one can read. */
const stacked = computed(() => !narrow.value && width.value > 0 && (width.value - 224) / props.periods.length < 272)
onMounted(() => {
  look()
  if (typeof ResizeObserver === 'undefined' || !root.value) return
  observer = new ResizeObserver(look)
  observer.observe(root.value)
})
const at = computed(() => Math.max(0, props.periods.findIndex((each) => (period.value === undefined ? each.now : each.key === period.value))))
const seen = computed(() => (narrow.value ? props.periods.slice(at.value, at.value + 1) : props.periods))
const turn = (by: 1 | -1): void => { hide(); period.value = props.periods[at.value + by]?.key }

// ---- Where the pointer is ----

const rtl = (): boolean => root.value !== null && getComputedStyle(root.value).direction === 'rtl'
/** So far above or below the rows still counts, in px. */
const beyond = 48
function placeAt(x: number, y: number): LoadPlace | undefined {
  const box = root.value
  if (!box) return undefined
  const under = box.querySelector('[data-load-tray]')?.getBoundingClientRect()
  if (under && y >= under.top && y <= under.bottom + beyond) return outside
  const rows = [...box.querySelectorAll<HTMLElement>('tr[data-load-row]')].map((row) => ({ id: row.dataset['loadRow']!, box: row.getBoundingClientRect() }))
  const [first, last] = [rows[0], rows.at(-1)]
  if (!first || !last || y < first.box.top - beyond || y > last.box.bottom + beyond) return undefined
  const row = rows.find((each) => y < each.box.bottom) ?? last
  const columns = [...box.querySelectorAll<HTMLElement>(`tr[data-load-row="${CSS.escape(row.id)}"] > [data-load-period]`)].map((cell) => ({ key: cell.dataset['loadPeriod']!, box: cell.getBoundingClientRect() }))
  // Over the names it is the period that stands nearest.
  const near = columns.map(({ key, box: { left, right } }) => ({ key, away: Math.max(left - x, x - right, 0) })).sort((left, right) => left.away - right.away)[0]
  const key = seen.value.length === 1 ? seen.value[0]!.key : near?.key
  return key === undefined ? undefined : { row: row.id, period: key }
}

// ---- Putting it there ----

const refusal = shallowRef<{ id: string; text: string }>()
function reasonFor(id: string, to: LoadPlace | null): string | undefined {
  const item = itemOf.value.get(id)
  return item && props.refuse?.({ id, from: placeOf(item), to })
}
/** False: it stays, and the reason stands at it. */
function commit(id: string, to: LoadPlace | null): Promise<unknown> | false | void {
  const item = itemOf.value.get(id)
  if (!item) return false
  refusal.value = undefined
  const reason = reasonFor(id, to)
  if (reason !== undefined) {
    refusal.value = { id, text: reason }
    return false
  }
  const answer = props.move?.({ id, from: placeOf(item), to })
  if (!(answer instanceof Promise)) return answer === false ? false : undefined
  sent.value = new Map([...sent.value, [id, to]])
  // A second move of the same thing is still under way: that one counts.
  const end = (): void => { sent.value = new Map([...sent.value].filter(([key, place]) => key !== id || place !== to)) }
  return answer.then((went) => {
    end()
    return went
  }, (failure: unknown) => {
    end()
    refusal.value = { id, text: errorText(failure, t) }
    throw failure
  })
}
const moveTo = (id: string, to: LoadPlace | null): void => { drag.move(id, to ?? outside) }

const rowOf = (id: string): LoadRow | undefined => props.rows.find((row) => row.id === id)
const periodOf = (key: string): LoadPeriod | undefined => props.periods.find((each) => each.key === key)
const nameOf = ({ row, period: key }: LoadPlace): string => [rowOf(row)?.label, periodOf(key)?.label].filter(Boolean).join(', ')
/** What a row would have in a period with this thing in it. */
function sumWith(id: string, to: LoadPlace): { sum: string; over: string | undefined } {
  const item = itemOf.value.get(id)
  const row = rowOf(to.row)
  const was = cells.value.get(cellKey(to.row, to.period))?.was ?? 0
  const load = Math.round((was + (item && !samePlace(placeOf(item), to) ? item.amount : 0)) * 1000) / 1000
  const limit = row ? capacityOf(row, to.period) : 0
  return { sum: t('ui.amountOf', { value: say(load), limit: say(limit, true) }), over: load > limit ? t('ui.amountOver', { n: say(Math.round((load - limit) * 1000) / 1000, true) }) : undefined }
}
function told(id: string, to: LoadPlace | null): string {
  const item = itemOf.value.get(id)
  const reason = item && !samePlace(placeOf(item), to) ? reasonFor(id, to) : undefined
  if (to === null) return [t('ui.loadTray'), reason].filter(Boolean).join('. ')
  const { sum, over } = sumWith(id, to)
  return [`${nameOf(to)}, ${reason === undefined ? [sum, over].filter(Boolean).join(', ') : ''}`.replace(/, $/, ''), reason].filter(Boolean).join('. ')
}

// ---- The one tab stop, and the keys ----

const focused = ref<string>()
const stops = computed(() => stopsOf(ordered.value, seen.value, cells.value, loose.value))
const stop = computed(() => {
  const all = stops.value.flatMap((each) => each.items)
  return all.find((item) => item.id === focused.value)?.id ?? all[0]?.id
})
const elementOf = (id: string): HTMLElement | null => root.value?.querySelector<HTMLElement>(`button[data-load-item="${CSS.escape(id)}"]`) ?? null
function onFocusin(event: FocusEvent): void {
  const element = event.target as HTMLElement
  const id = element.dataset['loadItem']
  if (id === undefined) return
  focused.value = id
  if (focusVisible(element) && !pressed.value) show(id)
}
function onKeydown(event: KeyboardEvent): void {
  const id = (event.target as HTMLElement).dataset['loadItem']
  if (id === undefined || event.defaultPrevented || event.altKey) return
  const item = itemOf.value.get(id)
  if (event.key === 'Escape') return hide()
  if (!event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'p' && item && movable(item)) {
    event.preventDefault()
    hide()
    planned.value = item
    return
  }
  const key = rtl() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] ?? event.key : event.key
  const next = walk(stops.value, id, key, event.ctrlKey || event.metaKey)
  if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(key)) return
  event.preventDefault()
  if (next !== undefined) elementOf(next)?.focus()
}

// ---- The card at a thing ----

const noted = ref<string>()
const pressed = ref<string>()
const planned = shallowRef<LoadItem>()
let delay: ReturnType<typeof setTimeout> | undefined
function show(id: string): void {
  noted.value = id
  claim(hide)
}
function hide(): void {
  clearTimeout(delay)
  delay = undefined
  noted.value = undefined
  release(hide)
}
function onOver(event: PointerEvent): void {
  if (event.pointerType === 'touch' || draft.value || pressed.value) return
  const id = (event.target as Element).closest<HTMLElement>('button[data-load-item]')?.dataset['loadItem']
  if (id === noted.value && id !== undefined) return
  const shown = noted.value !== undefined
  hide()
  if (id !== undefined) delay = setTimeout(() => show(id), shown ? 0 : tooltipDelay)
}
function press(item: LoadItem): void {
  hide()
  // Nothing to choose from: the press opens it.
  if (opens && !movable(item)) return emit('open', item)
  pressed.value = pressed.value === item.id ? undefined : item.id
}
const card = computed(() => {
  if (draft.value) return { mode: 'hand' as const, id: draft.value.id }
  if (refusal.value) return { mode: 'refused' as const, id: refusal.value.id }
  if (pressed.value !== undefined) return { mode: 'pressed' as const, id: pressed.value }
  return noted.value === undefined ? undefined : { mode: 'rest' as const, id: noted.value }
})
const stateText = (item: LoadItem): string => ({ planned: item.fixed ? t('ui.lanesFixed') : t('ui.lanesPlanned'), running: t('ui.running'), done: t('ui.lanesDone') })[item.state ?? 'planned']
const cardItem = computed(() => (card.value ? itemOf.value.get(card.value.id) : undefined))
const cardText = computed((): { line: string; sum?: string | undefined; over?: string | undefined } => {
  if (draft.value) return draft.value.to === null ? { line: t('ui.loadTray') } : { line: nameOf(draft.value.to), ...(refused.value === undefined ? sumWith(draft.value.id, draft.value.to) : {}) }
  return { line: cardItem.value ? [say(cardItem.value.amount, true), stateText(cardItem.value)].join(', ') : '' }
})
/** The next period in time, for the one move that needs no choice. */
const onward = computed(() => {
  const place = cardItem.value ? placeOf(cardItem.value) : null
  const next = place ? props.periods[props.periods.findIndex((each) => each.key === place.period) + 1] : undefined
  return place && next && reasonFor(cardItem.value!.id, { row: place.row, period: next.key }) === undefined ? { label: next.label, to: { row: place.row, period: next.key } } : undefined
})
function anchorOf(): Element | null {
  const id = card.value?.id
  if (id === undefined) return null
  if (draft.value && drag.lift.value?.by === 'pointer') return root.value?.querySelector('[data-way="comes"]') ?? (draft.value.to === null ? root.value?.querySelector('[data-load-tray]') : null) ?? elementOf(id)
  return elementOf(id)
}
const clearRefusal = (): void => { refusal.value = undefined }
watch(refusal, (now, _, cleanup) => {
  if (!now) return
  const listen = setTimeout(() => window.addEventListener('pointerdown', clearRefusal, { capture: true, once: true }), 0)
  window.addEventListener('keydown', clearRefusal, { capture: true, once: true })
  cleanup(() => { clearTimeout(listen); window.removeEventListener('pointerdown', clearRefusal, true); window.removeEventListener('keydown', clearRefusal, true) })
})
watch(draft, (now, last) => { if (now && !last) { hide(); pressed.value = undefined; refusal.value = undefined } })

const bound = new Map<string, Record<string, unknown>>()
/** Made once for each thing and outside of any render: a lift must not draw every cell anew. */
watch(() => [...itemOf.value.keys()], (ids) => {
  for (const id of bound.keys()) if (!ids.includes(id)) bound.delete(id)
  for (const id of ids) if (!bound.has(id)) {
    const { 'data-lifted': _, ...rest } = drag.item(id, { keys: true })
    bound.set(id, rest)
  }
}, { immediate: true })
const marks = computed(() => (props.marked ? new Set(props.marked) : undefined))
provide(loadKey, {
  reach, say, movable, press, stop, open: pressed,
  bind: (id) => { const item = itemOf.value.get(id); return item && movable(item) ? bound.get(id) ?? {} : {} },
  sentence: (item) => {
    const place = placeOf(item)
    return [item.label, say(item.amount, true), stateText(item), place ? nameOf(place) : t('ui.loadTray'), item.problem, item.note, typeof item.fixed === 'string' ? item.fixed : undefined].filter(Boolean).join(', ')
  },
  lifted: computed(() => {
    const lift = drag.lift.value
    return lift && draft.value ? { id: draft.value.id, by: lift.by, amount: itemOf.value.get(draft.value.id)?.amount ?? 0, refused: refused.value !== undefined, move: draft.value } : undefined
  }),
  selected: () => props.selected,
  marked: () => marks.value,
})
/** Every row of that period says what it would have; the one it stands in has it already. */
function moreFor(row: string, key: string): number | undefined {
  const to = draft.value?.to
  if (!to || to.period !== key || samePlace(draft.value!.from, to)) return undefined
  const item = itemOf.value.get(draft.value!.id)
  return item && !(draft.value!.from?.row === row && draft.value!.from.period === key) ? item.amount : undefined
}
const isTarget = (row: string, key: string): boolean => draft.value?.to?.row === row && draft.value.to.period === key

onBeforeUnmount(() => {
  observer?.disconnect()
  hide()
})
const placeholders: LoadRow[] = Array.from({ length: 5 }, (_, index) => ({ id: `ui-load-${index}`, label: '', capacity: 1 }))
const drawn = computed(() => (props.loading && props.rows.length === 0 ? [{ name: undefined, rows: placeholders }] : groups.value))
const blank = (row: string, key: string) => ({ row, period: key, capacity: 0, parts: [], goes: [], load: 0, was: 0 })
</script>

<template>
  <section ref="root" class="ui-load" :data-narrow="narrow || undefined" :data-stacked="stacked || undefined" :data-state="drag.lift.value?.by === 'pointer' ? 'moving' : undefined" :aria-busy="loading || undefined" @keydown="onKeydown" @focusin="onFocusin" @focusout="hide" @pointerover="onOver" @pointerleave="hide">
    <p v-if="error" class="ui-load__failed" role="alert"><Icon name="circle-exclamation-point" />{{ error }}<Button size="sm" @click="$emit('retry')">{{ t('ui.retry') }}</Button></p>
    <slot v-if="!loading && !error && rows.length === 0" name="empty"><EmptyState kind="first-use" :title="t('ui.loadEmpty')" /></slot>
    <div v-else-if="drawn.length > 0" class="ui-load__box" :style="{ maxBlockSize: height, '--periods': seen.length }">
      <table role="grid" :aria-label="label">
        <thead>
          <tr role="row">
            <th scope="col" role="columnheader" class="ui-load__name">{{ heading }}</th>
            <th v-for="each in seen" :key="each.key" scope="col" role="columnheader" class="ui-load__period" :data-now="each.now || undefined">
              <span class="ui-load__head">
                <Button v-if="narrow" size="sm" variant="ghost" :label="t('ui.previous')" :disabled="at === 0" @click="turn(-1)"><template #icon><Icon name="chevron-left" /></template></Button>
                <span class="ui-load__when">{{ each.label }}<span v-if="each.note" class="ui-load__quiet">{{ each.note }}</span></span>
                <span v-if="!loading" class="ui-load__total">{{ total(each.key) }}</span>
                <Button v-if="narrow" size="sm" variant="ghost" :label="t('ui.next')" :disabled="at >= periods.length - 1" @click="turn(1)"><template #icon><Icon name="chevron-right" /></template></Button>
              </span>
            </th>
          </tr>
        </thead>
        <tbody v-for="group in drawn" :key="group.name ?? ''" role="rowgroup">
          <tr v-if="group.name !== undefined" role="row" class="ui-load__group"><th :colspan="seen.length + 1" scope="rowgroup" role="rowheader"><span>{{ group.name }}</span></th></tr>
          <tr v-for="(row, index) in group.rows" :key="row.id" role="row" class="ui-load__row" :data-load-row="row.id">
            <th scope="row" role="rowheader" class="ui-load__name">
              <Skeleton v-if="loading && row.label === ''" width="8rem" />
              <component :is="opensRows ? 'button' : 'span'" v-else :type="opensRows ? 'button' : undefined" class="ui-load__title" @click="opensRows && $emit('openRow', row)">
                <slot name="label" :row="row"><span class="ui-load__label" :title="row.label">{{ row.label }}</span><span v-if="row.note" class="ui-load__quiet">{{ row.note }}</span></slot>
              </component>
            </th>
            <td v-if="row.error && !loading" :colspan="seen.length" role="gridcell" class="ui-load__broken">
              <span role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ row.error }}<Button size="sm" variant="ghost" @click="$emit('retry', row.id)">{{ t('ui.retry') }}</Button></span>
            </td>
            <template v-else>
              <LoadCell
                v-for="each in seen" :key="each.key" :cell="cells.get(cellKey(row.id, each.key)) ?? blank(row.id, each.key)" :away="row.away?.[each.key]" :more="moreFor(row.id, each.key)"
                :target="isTarget(row.id, each.key)" :loading="loading === true" :index="index"
              />
            </template>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="tray && !loading && rows.length > 0" class="ui-load__tray" data-load-tray :data-target="(draft && draft.from !== null && draft.to === null) || undefined">
      <p class="ui-load__tray-title">{{ t('ui.loadTray') }}<span class="ui-load__quiet">{{ say(loose.reduce((sum, item) => sum + item.amount, 0), true) }}</span></p>
      <p v-if="loose.length === 0 && !leftTray" class="ui-load__quiet">{{ t('ui.loadTrayNone') }}</p>
      <ul v-else>
        <li v-for="item in items.filter((each) => loose.includes(each) || each === leftTray)" :key="item.id"><LoadPiece :item="item" :as="draft?.id === item.id && draft.from !== null && drag.lift.value?.by === 'pointer' ? 'comes' : 'button'" whole /></li>
      </ul>
    </div>
    <LoadCard
      :item="cardItem" :mode="card?.mode ?? 'rest'" :line="cardText.line" :sum="cardText.sum" :over="cardText.over" :refused="card?.mode === 'refused' ? refusal?.text : card?.mode === 'hand' ? refused : undefined"
      :onward="onward?.label" :opens="opens" :movable="cardItem !== undefined && movable(cardItem)" :anchor="anchorOf"
      @close="pressed = undefined" @open="cardItem && $emit('open', cardItem)" @plan="planned = cardItem" @onward="cardItem && onward && moveTo(cardItem.id, onward.to)"
    >
      <template v-if="slots.note" #default="scope"><slot name="note" v-bind="scope" /></template>
    </LoadCard>
    <LoadPlan :item="planned" :rows="ordered" :periods="periods" :cells="base" :heading="heading ?? t('ui.lanesRow')" :tray="tray === true" :say="say" :refuse="reasonFor" @close="planned = undefined" @move="moveTo" />
    <drag.Words />
  </section>
</template>

<style scoped src="./LoadGrid.css"></style>
