<script lang="ts">
export type { Cell, CellGroup, CellState } from './cells'
</script>

<script setup lang="ts">
// CellGrid: many small things at once, one cell each, with its state in shape and colour: test cases,
// bins of a rack, imported rows. One tab stop with arrow keys; the name of the cell under the pointer
// or the focus stands below; at rest the names of the few that are asked for or wrong. With v-model a
// cell can be opened, with v-model:state a state filters.
import { computed, ref, useTemplateRef, watch, type FunctionalComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import Tooltip from '../Tooltip/Tooltip.vue'
import { useKeptFocus } from '../focus'
import { formatNumber, formatPercent } from '../format'
import { levelOf, rowsOf, shareText, stepFrom, type Cell, type CellGroup, type CellState } from './cells'

const props = withDefaults(defineProps<{
  /** What the cells are, "Refund cases": names the grid, not shown. */
  label: string
  groups: readonly CellGroup[]
  /** What a cell can be, in the order of the legend; the normal case without an icon. */
  states?: readonly CellState[] | undefined
  /** The key of the open cell, `null` for none. Leave it out and cells can only be read. */
  modelValue?: string | null | undefined
  /** The key of the chosen state, `null` for none. Leave it out and the legend cannot be pressed. */
  state?: string | null | undefined
  /** The keys a search found; the others fade. `null`: nobody searches. */
  found?: readonly string[] | null | undefined
  size?: 'sm' | 'md' | 'lg' | undefined
  /** `false` where something beside the grid names them, a list or the open one itself: at rest the line below stays empty, and only the pointer and the focus on another cell speak. */
  names?: boolean | undefined
  /** On the element of a cell: what `useDrag` binds. */
  cellAttrs?: ((cell: Cell) => Record<string, unknown>) | undefined
  /** The key of the cell something would land in. */
  target?: string | undefined
  /** `cells`: one row of small marks without words, for a table; named by its counts. */
  show?: 'all' | 'cells' | undefined
  /** Placeholders in place of the cells that are not there yet. */
  loading?: boolean | undefined
  loadingCells?: number | undefined
  /** Why the cells could not be read; offers to try again. Cells that are there stay. */
  error?: string | undefined
}>(), { states: () => [], modelValue: undefined, state: undefined, found: null, size: 'md', names: true, show: 'all', loadingCells: 40 })
const emit = defineEmits<{ 'update:modelValue': [key: string]; 'update:state': [key: string | null]; retry: [] }>()
defineSlots<{ empty?: () => unknown }>()

const { t, locale } = useI18n()
const root = useTemplateRef<HTMLElement>('root')
useKeptFocus(root)
/** How many cells fit side by side, where the group does not say. */
const fitting = ref(10)
/** From now on what changes may show it. Not the first paint, and not cells that only move to another row because the page got narrower. */
const ready = ref(false)
let frame = 0
function settle(): void {
  ready.value = false
  cancelAnimationFrame(frame)
  // The first frame paints what stands there, from the second one on a change is one.
  frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { ready.value = true }) })
}
function measure(): void {
  const cell = root.value?.querySelector<HTMLElement>('.ui-cell-grid__group:not([data-fixed]) .ui-cell-grid__cell')
  if (!cell || cell.offsetWidth === 0) return
  const gap = Number.parseFloat(getComputedStyle(cell.parentElement!).columnGap) || 0
  const now = Math.max(1, Math.floor((root.value!.clientWidth + gap) / (cell.offsetWidth + gap)))
  if (now === fitting.value) return
  fitting.value = now
  settle()
}
watch(root, (element, _, onCleanup) => {
  if (!element) return
  measure()
  settle()
  // No observer where the platform has none.
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
  observer?.observe(element)
  onCleanup(() => { cancelAnimationFrame(frame); observer?.disconnect() })
}, { flush: 'post' })
watch(() => [props.groups, props.size], measure, { flush: 'post' })

const rows = computed(() => rowsOf(props.groups, fitting.value))
const cells = computed(() => props.groups.flatMap(({ cells: own }) => own.filter(cell => cell !== null)))
const byKey = computed(() => new Map(cells.value.map(cell => [cell.key, cell])))
const states = computed(() => new Map(props.states.map(state => [state.key, state])))
const stateOf = (cell: Cell): CellState | undefined => states.value.get(cell.state ?? '')
/** States are given and this cell has none of them: drawn and said, never taken for the normal case. */
const unknown = (cell: Cell): boolean => props.states.length > 0 && stateOf(cell) === undefined
/** What the legend filters by: '' for all that have no state of ours. */
const keyOfState = (cell: Cell): string => stateOf(cell)?.key ?? ''
/** Nothing in it: a place to put something, drawn without a ground. */
const vacant = (cell: Cell): boolean => (levelOf(cell) ?? 1) <= 0
/** The states that only empty cells have: their name says already what `level` would. */
const vacancies = computed(() => new Set(props.states.map(({ key }) => key).filter((key) => { const own = cells.value.filter(({ state }) => state === key); return own.length > 0 && own.every(vacant) })))
function fillOf(cell: Cell): string | undefined {
  const level = levelOf(cell)
  if (level === undefined) return undefined
  if (level <= 0) return vacancies.value.has(cell.state ?? '') ? undefined : t('ui.cellEmpty')
  const n = shareText(level > 1 ? level - 1 : level, fraction => formatPercent(fraction, locale.value))
  return t(level > 1 ? 'ui.amountOver' : 'ui.cellFull', { n })
}
/** What a cell says after its label. */
const factsOf = (cell: Cell): string[] => [fillOf(cell), unknown(cell) ? t('ui.notKnown') : stateOf(cell)?.label].filter(text => text !== undefined)
const nameOf = (cell: Cell): string => [cell.label, ...factsOf(cell)].join(', ')
/** The state that filters. One that is no longer among the states filters nothing: no entry of the legend could take it off. Nor does "not known" where the grid has no states at all. */
const wanted = computed(() => (states.value.has(props.state ?? '') || (props.state === '' && props.states.length > 0) ? props.state! : undefined))
const counts = computed(() => {
  const missing = cells.value.filter(unknown).length
  // The one that filters stays when its last cell got a state: else nothing could take the filter off.
  return [...props.states.map(state => ({ ...state, count: cells.value.filter(cell => cell.state === state.key).length })), ...(missing > 0 || wanted.value === '' ? [{ key: '', label: t('ui.notKnown'), icon: undefined, tone: undefined, count: missing }] : [])]
})

/** In the legend the normal case shows a bar where its cells have one. */
const levelled = computed(() => new Set(cells.value.filter(cell => (levelOf(cell) ?? 0) > 0).map(({ state }) => state ?? '')))

const matches = computed(() => (props.found === null ? undefined : new Set(props.found)))
const off = (cell: Cell): boolean => (matches.value !== undefined && !matches.value.has(cell.key)) || (wanted.value !== undefined && keyOfState(cell) !== wanted.value)
const opens = computed(() => props.modelValue !== undefined)
/** A search or the legend asks for some of them. */
const asked = computed(() => wanted.value !== undefined || matches.value !== undefined)
const lit = computed(() => (asked.value ? cells.value.filter(cell => !off(cell)) : cells.value))
/** What the line below says while no cell speaks: a few that were asked for, else a few that are wrong. */
const named = 3
const resting = computed(() => {
  if (!props.names) return undefined
  const own = asked.value ? lit.value : cells.value.filter(cell => stateOf(cell)?.tone === 'danger')
  const wrong = asked.value ? [] : props.states.filter(state => own.some(cell => cell.state === state.key))
  return own.length > named * 4 ? undefined : { what: wrong.length === 1 ? wrong[0]!.label : undefined, cells: own.length > named + 1 ? own.slice(0, named) : own, more: own.length > named + 1 ? own.length - named : 0 }
})

/** The cell of the one tab stop (none while nothing was found), the one under the pointer and the one with the focus. */
const last = ref<string>()
const stop = computed(() => [last.value, props.modelValue].find(key => key != null && lit.value.some(cell => cell.key === key)) ?? lit.value[0]?.key)
const under = ref<string>()
const focused = ref<string>()
const elementOf = (key: string): HTMLElement | null => root.value?.querySelector(`[data-key="${CSS.escape(key)}"]`) ?? null
/** Puts the focus on a cell: after a search, or back from what it opened. */
function focus(key: string): void {
  last.value = key
  elementOf(key)?.focus()
}
defineExpose({ focus })
const turned = (): boolean => getComputedStyle(root.value!).direction === 'rtl'
/** One listener for all: the cell an event belongs to. Not any `data-key`: the grid may stand in a row or a card that has one. */
const keyOf = (event: Event): string | undefined => (event.target as Element).closest<HTMLElement>('.ui-cell-grid__cell')?.dataset['key']
/** Whichever came last speaks: the arrow keys also while the pointer rests on another cell. */
function onFocus(event: Event): void {
  last.value = focused.value = keyOf(event)
  under.value = undefined
}
function onKey(event: KeyboardEvent): void {
  const from = keyOf(event)
  if (from === undefined || event.altKey) return
  if (!/^(Arrow|Home$|End$|Page)/.test(event.key)) return
  event.preventDefault()
  const mirrored = turned() ? { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] : undefined
  // While some are asked for, the keys go from one of them to the next: four refused rows of 480 are four steps.
  const open = asked.value ? rows.value.map(row => ({ ...row, cells: row.cells.map(cell => (cell && (cell.key === from || !off(cell)) ? cell : null)) })) : rows.value
  const next = stepFrom(open, from, mirrored ?? event.key, event.ctrlKey || event.metaKey, props.groups.map(group => group.columns !== undefined))
  if (next) focus(next.key)
}
/** Where a cell stands from the start to the end of the grid, 0 to 1. */
function placeOf(key: string): number {
  const cell = elementOf(key)?.getBoundingClientRect(), box = root.value?.getBoundingClientRect()
  if (!cell || !box || box.width <= cell.width) return 0
  const from = Math.min(1, Math.max(0, (cell.left - box.left) / (box.width - cell.width)))
  return turned() ? 1 - from : from
}
watch(cells, () => { if (under.value !== undefined && !byKey.value.has(under.value)) under.value = undefined })
/** Its own component, so that the pointer on its way over 500 cells renders this line and not the grid. */
const Reading: FunctionalComponent<object, [], { default(props: { cell: Cell | undefined; at: number | undefined }): unknown }> = (_, { slots }) => {
  const on = under.value ?? focused.value
  // The open one stands beside the grid, with more than the line has.
  const now = !props.names && on === props.modelValue ? undefined : on
  return slots.default({ cell: byKey.value.get(now ?? (asked.value || !props.names ? '' : props.modelValue) ?? ''), at: now === undefined ? undefined : placeOf(now) })
}
const summary = computed(() => `${props.label}: ${counts.value.filter(({ count }) => count > 0).map(({ label, count }) => `${label} ${formatNumber(count, locale.value)}`).join(', ')}`)
const heading = (group: CellGroup, index: number): string | undefined => group.down?.[index]
/** Said once, above the first of them. */
const partAt = (index: number): string | undefined => (props.groups[index]!.part === props.groups[index - 1]?.part ? undefined : props.groups[index]!.part)
</script>

<template>
  <p v-if="show === 'cells' && cells.length === 0" class="ui-cell-strip__instead" :aria-busy="loading || undefined"><Skeleton v-if="loading && !error" width="6rem" /><template v-else>{{ error ?? t('ui.chartEmpty') }}</template></p>
  <div v-else-if="show === 'cells'" class="ui-cell-strip" role="img" :aria-label="summary">
    <span v-for="cell in cells" :key="cell.key" class="ui-cell-strip__mark" :data-tone="stateOf(cell)?.tone" :data-unknown="unknown(cell) || undefined" />
    <Tooltip kind="label" :text="summary" />
  </div>
  <div v-else ref="root" class="ui-cell-grid" :data-size="size" :data-opens="opens || undefined" :data-levels="cells.some(({ level }) => level !== undefined) || undefined" :data-noted="(size === 'lg' && cells.some(({ note }) => note !== undefined)) || undefined" :data-ready="ready || undefined" :data-state="loading && cells.length > 0 ? 'refreshing' : undefined" :aria-busy="loading || undefined">
    <div v-if="error && cells.length === 0" class="ui-cell-grid__instead" role="alert"><p><Icon name="circle-exclamation-point" size="sm" />{{ error }}</p><Button data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></div>
    <div v-else-if="loading && cells.length === 0" class="ui-cell-grid__waiting" aria-hidden="true"><span v-for="cell in loadingCells" :key="cell" /></div>
    <p v-else-if="cells.length === 0" class="ui-cell-grid__instead"><slot name="empty">{{ t('ui.chartEmpty') }}</slot></p>
    <template v-else>
      <div class="ui-cell-grid__head">
        <!-- `role` because Safari drops a list without bullets. -->
        <ul v-if="counts.length > 0" class="ui-cell-grid__legend" role="list">
          <li v-for="entry in counts" :key="entry.key">
            <component
              :is="state === undefined ? 'span' : 'button'" class="ui-cell-grid__entry" :type="state === undefined ? undefined : 'button'" :aria-pressed="state === undefined ? undefined : state === entry.key"
              v-on="state === undefined ? {} : { click: () => emit('update:state', state === entry.key ? null : entry.key) }"
            >
              <span class="ui-cell-grid__key" :data-tone="entry.tone ?? 'neutral'" :data-unknown="entry.key === '' || undefined" :data-vacant="vacancies.has(entry.key) || undefined"><Icon v-if="entry.icon" :name="entry.icon" size="sm" /><i v-else-if="levelled.has(entry.key)" /></span>{{ entry.label }} <b>{{ formatNumber(entry.count, locale) }}</b>
            </component>
          </li>
        </ul>
        <span class="ui-cell-grid__found" role="status">{{ matches && t('ui.cellsFound', { n: formatNumber(lit.length, locale), total: formatNumber(cells.length, locale) }) }}</span>
      </div>

      <div
        class="ui-cell-grid__groups" role="grid" :aria-label="label" @keydown="onKey" @click="keyOf($event) !== undefined && opens && emit('update:modelValue', keyOf($event)!)"
        @pointerover="under = keyOf($event)" @pointerleave="under = undefined" @focusin="onFocus" @focusout="focused = undefined"
      >
        <template v-for="(group, at) in groups" :key="group.key">
          <div v-if="partAt(at)" class="ui-cell-grid__part" aria-hidden="true">{{ partAt(at) }}</div>
          <div class="ui-cell-grid__group" role="rowgroup" :aria-label="[group.part, group.label].filter(Boolean).join(', ') || undefined" :data-fixed="group.columns ? '' : undefined" :data-named="group.down ? '' : undefined" :style="{ '--columns': group.columns ?? fitting }">
            <div v-if="group.label" class="ui-cell-grid__title" aria-hidden="true">{{ group.label }}</div>
            <div v-if="group.across" class="ui-cell-grid__row" role="row">
              <span v-if="group.down" role="presentation" /><span v-for="name in group.across" :key="name" class="ui-cell-grid__name" role="columnheader">{{ name }}</span>
            </div>
            <template v-for="row in rows" :key="`${row.group}-${row.index}`">
              <div v-if="row.group === at" class="ui-cell-grid__row" role="row">
                <span v-if="group.down" class="ui-cell-grid__name" role="rowheader">{{ heading(group, row.index) }}</span>
                <template v-for="(cell, column) in row.cells" :key="cell?.key ?? column">
                  <span v-if="cell === null" role="gridcell" />
                  <component
                    :is="opens ? 'button' : 'span'" v-else v-bind="cellAttrs?.(cell)" role="gridcell" class="ui-cell-grid__cell" :type="opens ? 'button' : undefined"
                    :data-key="cell.key" :tabindex="stop === cell.key ? 0 : -1" :aria-label="nameOf(cell)" :aria-selected="opens ? modelValue === cell.key : undefined"
                    :data-tone="stateOf(cell)?.tone ?? 'neutral'" :data-unknown="unknown(cell) || undefined" :data-vacant="vacant(cell) || undefined" :data-off="off(cell) || undefined" :data-found="(matches?.has(cell.key) && !off(cell)) || undefined" :data-target="target === cell.key || undefined"
                  >
                    <span v-if="cell.text">{{ cell.text }}</span>
                    <span v-if="cell.note && size === 'lg'" class="ui-cell-grid__note"><template v-for="(part, index) in cell.note.split(/(?<=-)/)" :key="index"><wbr v-if="index > 0">{{ part }}</template></span>
                    <Icon v-if="stateOf(cell)?.icon" :key="cell.state ?? ''" class="ui-cell-grid__mark" :name="stateOf(cell)!.icon!" size="sm" />
                    <span v-if="!vacant(cell) && levelOf(cell) !== undefined" class="ui-cell-grid__level" :data-over="levelOf(cell)! > 1 || undefined"><i :style="{ '--level': Math.min(1, levelOf(cell)!), '--limit': levelOf(cell)! > 1 ? 1 / levelOf(cell)! : undefined }" /></span>
                  </component>
                </template>
              </div>
            </template>
          </div>
        </template>
      </div>
      <p v-if="error" class="ui-cell-grid__failed" role="alert">{{ error }} <Button size="sm" variant="ghost" data-action="retry" :loading="loading" @click="emit('retry')">{{ t('ui.retry') }}</Button></p>
      <Reading v-slot="{ cell, at }">
        <div class="ui-cell-grid__foot" :data-quiet="!names || undefined" :data-now="at === undefined && !(asked && resting?.cells.length) ? undefined : ''" :style="{ '--at': at ?? 0 }" aria-hidden="true">
          <!-- It keeps its room while a cell speaks, so nothing below moves. -->
          <ul v-if="resting && resting.cells.length > 0 && (asked || !modelValue)" class="ui-cell-grid__rest" :data-away="cell ? '' : undefined">
            <li v-if="resting.what" data-what>{{ resting.what }}</li>
            <li v-for="one in resting.cells" :key="one.key">{{ one.label }}</li>
            <li v-if="resting.more > 0" data-more>{{ t('ui.andMore', { n: formatNumber(resting.more, locale) }) }}</li>
          </ul>
          <p v-if="cell" class="ui-cell-grid__reading"><b>{{ cell.label }}</b><span v-for="fact in factsOf(cell)" :key="fact">{{ fact }}</span></p>
        </div>
      </Reading>
    </template>
  </div>
</template>

<style scoped src="./CellGrid.css"></style>
