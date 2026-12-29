<script setup lang="ts">
// LanesRow: one row of Lanes: its name, its bars, and what they add up to. It draws; what a press or a key
// does is decided in Lanes.vue.
import { computed, inject, onBeforeUpdate, ref, watch } from 'vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { formatNumber } from '../../format'
import { lanesKey } from './context'
import { drawnOf, stand, type Drawn } from './drawn'
import type { Line, Margin, Shown } from './lanes'
import type { Draft } from './moving'
import { loadsIn } from './rules'
import { momentOf } from './time'

const props = defineProps<{
  line: Line
  /** While something is in the hand: the bars as they would stand, and on which line; the same object as long as nothing changed. */
  stack?: { items: readonly Shown[]; tracks: number; trackOf: ReadonlyMap<string, number> } | undefined
  /** For a sum over the rows in it. */
  summed?: readonly Shown[] | undefined
  /** From the first to the last bar in it, while one of them is in the hand. */
  span?: { start: number; end: number } | undefined
  index: number
  tree: boolean
  /** Only while something in this row moves. */
  draft?: Draft | undefined
  /** The one tab stop: a bar, or '' for the name. */
  stop?: string | undefined
  selected?: string | undefined
  /** These stand out; the others step back. */
  marked?: ReadonlySet<string> | undefined
  /** The bar whose menu is within reach. */
  menu?: string | undefined
  /** How far the end of one of them may go before it runs into something fixed. */
  spare?: { id: string; from: number; to: number } | undefined
  /** What is left before something booked in this row, at rest too. */
  margins?: readonly Margin[] | undefined
  /** The bar a new link would lead to. */
  tied?: string | undefined
  /** It would not take what is in the hand at this time. */
  closed?: boolean | undefined
  loading: boolean
}>()

const lanes = inject(lanesKey)!
const { axis, calendar, measure, words, moving, ties } = lanes
const { t } = words
const row = ref<HTMLElement | null>(null)
const lane = ref<HTMLElement | null>(null)
/** Out of sight in a long plan: only its name and its height. */
const far = lanes.useRow(row, () => props.stop !== undefined || props.draft !== undefined)
const actions = ref<InstanceType<typeof Menu>[]>([])

const pushed = computed(() => new Map(props.draft?.pushed.map((shift) => [shift.id, shift])))
const items = computed(() => props.stack?.items ?? props.line.items)
const trackOf = computed(() => props.stack?.trackOf ?? props.line.trackOf)
const conflictsOf = (id: string) => (props.draft?.against ?? lanes.conflicts.value).get(id) ?? []
function extraOf(shown: Shown): { text: string; wrong?: boolean } {
  const [worst] = conflictsOf(shown.id)
  if (worst) return { text: t('ui.lanesTooEarly', { by: worst.days === undefined ? words.span(worst.by) : words.dayCount(worst.days) }), wrong: true }
  const room = props.margins?.find((margin) => margin.id === shown.id)
  if (room) return { text: room.text }
  const was = pushed.value.has(shown.id) ? lanes.itemOf(shown.id) : undefined
  return { text: was ? t('ui.lanesWas', { date: words.short(was.start, was.days, was.mark && !was.early) }) : '' }
}
const aways = computed(() => (props.line.row.away ?? []).map((away) => {
  const at = axis.value.at(momentOf(away.start))
  return { ...away, at, size: axis.value.at(momentOf(away.end, true)) - at }
}).filter((away) => away.size > 0))
/** Whether the name beside a bar that ends here stands on the ground of a stretch: it begins 8 px behind the bar. */
const isAway = (end: number): boolean => aways.value.some((away) => away.at <= end + 8 / measure.calm.value && end < away.at + away.size)
/** By pointer over another row: here only the bar itself stays, as its old place; there it is drawn, but it is not there. */
const elsewhere = computed(() => props.draft?.by === 'pointer' && props.draft.row !== lanes.itemOf(props.draft.id)?.row)
const stays = (id: string): boolean => props.line.items.some((item) => item.id === id)
const comes = (id: string): boolean => elsewhere.value && id === props.draft!.id && !stays(id)
const left = (id: string): boolean => elsewhere.value && id === props.draft!.id && stays(id)
/** Where what moves came from. */
const origins = computed(() => (props.draft === undefined ? [] : props.line.items.filter((item) => (item.id === props.draft!.id && !elsewhere.value) || pushed.value.has(item.id)).map((item) => ({ id: item.id, mark: item.mark, track: props.line.trackOf.get(item.id) ?? 0, ...stand(item, axis.value) }))))
const drawn = computed(() => drawnOf({ items: far.value ? [] : items.value, trackOf: trackOf.value, axis: axis.value, px: measure.calm.value, rowLabel: props.line.row.label, rowFixed: !!props.line.row.fixed, away: [...aways.value.filter((away) => away.label), ...origins.value], textWidth: measure.textWidth, line: measure.size.value.line, extraOf }))
function gapOf(room: { id: string; from: number; to: number } | undefined): { at: number; size: number; track: number } | undefined {
  if (!room) return undefined
  const at = axis.value.at(room.from)
  const size = axis.value.at(room.to) - at
  return size * measure.calm.value < 4 ? undefined : { at, size, track: trackOf.value.get(room.id) ?? 0 }
}
const slack = computed(() => gapOf(props.spare))
const gaps = computed(() => (props.margins ?? []).flatMap((margin) => gapOf(margin) ?? []))
const span = computed(() => {
  const all = props.span ?? props.line.span
  return all && { at: axis.value.at(all.start), end: axis.value.at(all.end) }
})

/** One sentence that says all of it, for who cannot see where it stands. */
function sentence({ shown }: Drawn): string {
  const { item } = shown
  const names = (ids: readonly string[]) => words.list(ids.filter((id) => lanes.itemOf(id)).map((id) => lanes.nameOf(id, shown.id)))
  const waiting = lanes.waiting.value.get(shown.id) ?? []
  const capacity = item.load === undefined ? [] : [lanes.loadText(item.load)]
  return [
    item.label, words.dates(shown), ...(shown.mark ? [] : [words.length(shown)]), words.state(shown),
    ...(!shown.mark && 'progress' in item && item.progress !== undefined ? [new Intl.NumberFormat(words.locale.value, { style: 'percent' }).format(item.progress)] : []),
    ...capacity, ...(item.note === undefined ? [] : [item.note]), ...(item.problem === undefined ? [] : [item.problem]),
    ...(names(shown.after) === '' ? [] : [t('ui.lanesAfter', { names: names(shown.after) })]),
    ...(names(waiting) === '' ? [] : [t('ui.lanesHoldsUp', { names: names(waiting) })]),
    ...conflictsOf(shown.id).map((each) => words.conflict(each, lanes)),
    ...[lanes.spareText(shown.id, props.draft !== undefined)].filter((text) => text !== ''),
    ...(typeof item.fixed === 'string' ? [item.fixed] : []),
  ].join(', ')
}

// ---- What it adds up to ----

const capacity = computed(() => props.line.row.capacity)
/** What the page foresees, by the period it is about; while something is in the hand only what the bars say. */
const foreseen = computed(() => new Map(props.draft ? [] : (props.line.row.foreseen ?? []).map((each) => [Math.floor(axis.value.at(momentOf(each.at))), each])))
const loads = computed(() => {
  if (capacity.value === undefined || far.value) return []
  const now = loadsIn(props.summed ?? items.value, (id) => lanes.itemOf(id)?.item.load ?? 0, axis.value, calendar.value)
  const free = [...foreseen.value.keys()].filter((unit) => unit >= 0 && unit < axis.value.units && !now.some((cell) => cell.unit === unit)).map((unit) => ({ unit, load: 0, ids: [] }))
  return [...now, ...free].map((cell) => {
    // Too much already is said first.
    const later = cell.load > capacity.value! ? undefined : foreseen.value.get(cell.unit)
    return { ...cell, later, ...(later ? fitting([later.text], true) : sumOf(cell.load)) }
  })
})
/** As much as there is room for: "26.8 of 24 h", else what is too much, "+2.8 h", else the sign; under what is not full the figure, or only its line. */
function sumOf(load: number): { mark: boolean; text: string } {
  const over = load > capacity.value!
  const texts = over ? [lanes.loadText(load, capacity.value), `+${lanes.loadText(tooMuch(load))}`] : [lanes.loadText(load), formatNumber(load, words.locale.value)]
  return fitting(texts, over)
}
/** The longest that has room; of what must not be missed the sign, where none has. */
function fitting(texts: readonly string[], must: boolean): { mark: boolean; text: string } {
  const text = texts.find((each) => measure.textWidth(each, true) <= measure.calm.value - 14)
  return { mark: must && text === undefined, text: text ?? '' }
}
const tooMuch = (load: number): number => Math.round((load - capacity.value!) * 100) / 100
const sumLabel = (cell: { unit: number; load: number; later?: { label: string } | undefined }): string => [
  `${props.line.row.label}, ${words.short(axis.value.timeAt(cell.unit), axis.value.scale !== 'hours')}: ${lanes.loadText(cell.load, capacity.value)}`,
  ...(cell.load > capacity.value! ? [t('ui.lanesOver', { n: lanes.loadText(tooMuch(cell.load)) })] : []), ...(cell.later ? [cell.later.label] : []),
].join(', ')

// ---- An arrow to a bar that is out of sight ----

const beyond = computed((): { side: 'start' | 'end'; item: Shown } | undefined => {
  const { from, to } = measure.sight.value
  if (drawn.value.length === 0 || props.draft || drawn.value.some((bar) => bar.at + bar.size > from && bar.at < to)) return undefined
  const near = [...drawn.value].sort((left, right) => Math.min(Math.abs(left.at - to), Math.abs(left.at + left.size - from)) - Math.min(Math.abs(right.at - to), Math.abs(right.at + right.size - from)))[0]!
  return { side: near.at >= to ? 'end' : 'start', item: near.shown }
})

/** The bar that begins out of sight and goes on in it: its text stays at the edge, as long as there is room for it. */
const cut = computed(() => drawn.value.find((bar) => bar.at < measure.sight.value.from && bar.at + bar.size > measure.sight.value.from))
const stuck = computed(() => cut.value?.id)
const covered = computed(() => cut.value !== undefined && (cut.value.at + cut.value.size - measure.sight.value.from) * measure.calm.value < measure.textWidth(cut.value.inside) + (cut.value.icon ? 20 : 0) + 16)

// ---- A bar glides to its new place ----

const barOf = (id: string): HTMLElement | null => lane.value?.querySelector<HTMLElement>(`[data-lane-item="${CSS.escape(id)}"]`) ?? null
/** Px each bar stood at in the picture before. */
let stood = new Map<string, number>()
let unit = 0
onBeforeUpdate(() => {
  unit = measure.calm.value
})
watch(drawn, (now, before) => {
  stood = new Map(before.map((bar) => [bar.id, bar.at * unit]))
  // Another zoom is another picture, not a move.
  const same = unit === 0 || unit === measure.calm.value
  for (const bar of now) {
    const from = stood.get(bar.id)
    const to = bar.at * measure.calm.value
    if (from === undefined || !same || Math.abs(from - to) < 1) continue
    const delay = lanes.glide(bar.id)
    if (delay !== undefined) glide(barOf(bar.id), from - to, delay)
  }
}, { flush: 'post' })
function glide(bar: HTMLElement | null, by: number, delay: number): void {
  if (!bar?.animate) return
  const style = getComputedStyle(bar)
  const read = (name: string): string => style.getPropertyValue(name).trim()
  // A token that is a calc() comes back as text; this one is a time in every look.
  const ms = (name: string): number => parseFloat(read(name)) * (/\ds$/.test(read(name)) && !read(name).endsWith('ms') ? 1000 : 1) || 0
  if (Number(read('--ui-motion')) === 0) return
  // From where it is seen now: a second push on its way does not jump.
  const rest = parseFloat(style.translate) || 0
  for (const animation of bar.getAnimations()) if (animation.id === 'lane') animation.cancel()
  const side = style.direction === 'rtl' ? -1 : 1
  bar.animate({ translate: [`${rest + side * by}px 0`, '0 0'] }, { id: 'lane', duration: ms('--ui-duration'), delay, easing: read('--ui-ease') || 'ease', fill: 'backwards' })
}

/** Px of what is written behind a bar: its menu comes after it. */
const behindOf = (bar: Drawn): number => (!bar.ahead && bar.size * measure.calm.value < 88 && (bar.beside || bar.extra || (bar.icon && bar.iconBeside)) ? [bar.beside, bar.extra].filter((text) => text !== '').reduce((sum, text) => sum + measure.textWidth(text) + 8, bar.icon && bar.iconBeside ? 20 : 0) + (bar.shown.mark ? 8 : 4) : 0)
const place = (bar: { at: number; size: number; track: number }) => ({ '--at': bar.at, '--size': bar.size, '--track': bar.track })
const onMenu = (id: string): void => {
  if (props.menu === id) actions.value[0]?.toggle()
}
defineExpose({ onMenu })
</script>

<template>
  <div
    ref="row" class="ui-lanes__row" role="row" :data-lane-row="line.row.id" :aria-rowindex="index + 2" :aria-level="tree ? line.level : undefined" :aria-expanded="line.open"
    :data-selected="selected === line.row.id || undefined" :data-closed="closed || undefined" :style="{ '--tracks': stack?.tracks ?? line.tracks, '--sums': capacity === undefined ? 0 : 1 }"
  >
    <div class="ui-lanes__name" role="rowheader" :style="{ '--level': line.level - 1 }">
      <button v-if="line.open !== undefined" type="button" class="ui-lanes__fold" tabindex="-1" :aria-label="t(line.open ? 'ui.lanesFold' : 'ui.lanesUnfold', { row: line.row.label })" @click="lanes.fold(line.row.id, !line.open)">
        <Icon name="chevron-right" size="sm" />
      </button>
      <span v-else-if="tree" class="ui-lanes__fold" />
      <component
        :is="lanes.opensRows() || line.open !== undefined ? 'button' : 'span'" class="ui-lanes__title" data-lane-title
        :type="lanes.opensRows() || line.open !== undefined ? 'button' : undefined" :tabindex="stop === '' ? 0 : -1" @click="lanes.openRow(line.row)"
      >
        <!-- A row nobody knows yet has nothing for the page to write. -->
        <Skeleton v-if="loading && line.row.label === ''" width="60%" />
        <slot v-else name="label" :row="line.row" :level="line.level">
          <Icon v-if="line.row.icon" :name="line.row.icon" size="sm" />
          <span class="ui-lanes__label" :title="line.row.label">{{ line.row.label }}</span>
          <span v-if="line.row.note" class="ui-lanes__quiet">{{ line.row.note }}</span>
          <Icon v-if="line.row.fixed" name="lock" size="sm" class="ui-lanes__locked" />
        </slot>
        <span v-if="aways.length > 0" class="ui-visually-hidden">, {{ words.aways(line.row).join(', ') }}</span>
      </component>
    </div>

    <div ref="lane" class="ui-lanes__lane" role="gridcell" :aria-label="line.items.length === 0 ? (loading ? undefined : t('ui.lanesNone')) : far ? words.list(line.items.map((item) => item.item.label)) : undefined">
      <span v-for="away in aways" :key="`${away.start}`" class="ui-lanes__away" :style="place({ ...away, track: 0 })"><span v-if="away.label">{{ away.label }}</span></span>
      <span v-if="slack" class="ui-lanes__spare" aria-hidden="true" :style="place(slack)" />
      <span v-for="gap in gaps" :key="gap.at" class="ui-lanes__margin" aria-hidden="true" :style="place(gap)" />
      <span v-if="span" class="ui-lanes__span" :style="{ '--at': span.at, '--size': span.end - span.at }" />
      <span v-if="loading" class="ui-lanes__waiting" :style="{ '--n': index % 5 }"><Skeleton shape="rect" height="100%" /></span>
      <span v-else-if="line.row.error" class="ui-lanes__error" role="alert">
        <Icon name="circle-exclamation-point" size="sm" />{{ line.row.error }}<Button size="sm" variant="ghost" @click="lanes.retry(line.row.id)">{{ t('ui.retry') }}</Button>
      </span>
      <template v-else>
        <span v-for="origin in origins" :key="`was-${origin.id}`" class="ui-lanes__origin" :data-mark="origin.mark || undefined" :style="place(origin)" />
        <template v-for="bar in drawn" :key="bar.id">
          <component
            :is="comes(bar.id) ? 'span' : 'button'" v-bind="comes(bar.id) ? { 'data-lane-comes': bar.id, 'aria-hidden': true } : { ...(moving.answers(bar.shown) ? moving.bind(bar.id)?.bar : {}), ...(moving.grips(bar.shown) === 'none' ? { 'aria-describedby': undefined } : {}), type: 'button', 'data-lane-item': bar.id, tabindex: stop === bar.id ? 0 : -1, 'aria-label': sentence(bar) }"
            class="ui-lanes__bar" :style="place(bar)" :aria-pressed="selected === bar.id || undefined" :aria-haspopup="menu === bar.id ? 'menu' : undefined"
            :data-state="bar.shown.item.state ?? 'planned'" :data-problem="bar.shown.item.problem !== undefined || conflictsOf(bar.id).length > 0 || undefined" :data-mark="bar.shown.mark || undefined"
            :data-fixed="!!bar.shown.item.fixed || undefined" :data-grip="moving.grips(bar.shown)" :data-thin="bar.thin || undefined" :data-cut-start="bar.cutStart || undefined" :data-cut-end="bar.cutEnd || undefined"
            :data-lifted="draft?.id === bar.id && !left(bar.id) ? draft.by : undefined" :data-left="left(bar.id) || undefined" :data-refused="(draft?.id === bar.id && !left(bar.id) && draft.refused !== undefined) || undefined"
            :data-tied="tied === bar.id ? ties.now.value?.refused === undefined ? '' : 'refused' : undefined"
            :data-back="(marked !== undefined && !marked.has(bar.id)) || undefined" @click="lanes.open(bar.shown.item, line.row)" @contextmenu.prevent="onMenu(bar.id)"
          >
            <span v-if="'progress' in bar.shown.item && bar.shown.item.progress !== undefined" class="ui-lanes__progress" :style="{ '--progress': Math.min(1, Math.max(0, bar.shown.item.progress)) }" />
            <span v-if="bar.inside || (bar.icon && !bar.iconBeside)" class="ui-lanes__text" :data-stuck="stuck === bar.id ? covered ? 'covered' : '' : undefined" :data-two="bar.detail !== '' || undefined" :data-brief="bar.brief || undefined" :data-menu="(menu === bar.id && bar.size * measure.calm.value >= 88) || undefined"><Icon v-if="bar.icon && !bar.iconBeside" :name="bar.icon" size="sm" /><span v-if="bar.inside" class="ui-lanes__label">{{ bar.inside }}</span><span v-if="bar.detail" class="ui-lanes__detail">{{ bar.detail }}</span></span>
            <template v-if="!comes(bar.id) && moving.resizable(bar.shown)">
              <span v-if="moving.grips(bar.shown) === 'all'" class="ui-lanes__edge" data-edge="start" v-bind="moving.bind(bar.id)?.start" />
              <span class="ui-lanes__edge" data-edge="end" v-bind="moving.bind(bar.id)?.end" />
            </template>
            <span v-if="!comes(bar.id) && ties.can()" class="ui-lanes__tie" v-bind="ties.bind(bar.id)" />
            <!-- Part of the button: a small bar is taken by its name, too. -->
            <span v-if="bar.beside || bar.extra || (bar.icon && bar.iconBeside)" class="ui-lanes__beside" :data-ahead="bar.ahead || undefined" :data-away="isAway(bar.ahead ? bar.at - 16 / measure.calm.value : bar.at + bar.size) || undefined">
              <Icon v-if="bar.icon && bar.iconBeside" :name="bar.icon" size="sm" />
              <span v-if="bar.beside">{{ bar.beside }}</span><span v-if="bar.extra" :data-problem="bar.shown.item.problem !== undefined || conflictsOf(bar.id).length > 0 || undefined" :data-margin="margins?.some(({ id }) => id === bar.id) || undefined">{{ bar.extra }}</span>
            </span>
          </component>
          <span v-if="menu === bar.id" class="ui-lanes__menu" :data-inside="bar.size * measure.calm.value >= 88 || undefined" :style="{ ...place(bar), '--behind': `${behindOf(bar)}px` }">
            <Menu ref="actions" :items="lanes.menuOf(bar.shown)" :label="t('ui.actionsFor', { row: lanes.calledFor(bar.shown) })">
              <template #trigger="{ toggle, expanded }">
                <button type="button" class="ui-lanes__more" :aria-label="t('ui.actionsFor', { row: lanes.calledFor(bar.shown) })" v-bind="expanded" @click="toggle"><Icon name="ellipsis" size="sm" /></button>
              </template>
            </Menu>
          </span>
        </template>
      </template>
      <span v-if="beyond && !loading && !line.row.error" class="ui-lanes__beyond" :data-side="beyond.side">
        <button type="button" tabindex="-1" :aria-label="t('ui.lanesGoTo', { name: beyond.item.item.label })" :title="`${beyond.item.item.label}, ${words.dates(beyond.item)}`" @click="lanes.goTo({ row: line.row.id, item: beyond.item.id }, 'scroll')">
          <Icon v-if="beyond.side === 'start'" name="arrow-left" size="sm" />{{ words.short(beyond.item.start, beyond.item.days, beyond.item.mark && !beyond.item.early) }}<Icon v-if="beyond.side === 'end'" name="arrow-right" size="sm" />
        </button>
      </span>
      <component
        :is="lanes.opensLoads() ? 'button' : 'span'" v-for="cell in loads" :key="cell.unit" :type="lanes.opensLoads() ? 'button' : undefined" class="ui-lanes__sum"
        :role="lanes.opensLoads() ? undefined : 'img'" :tabindex="lanes.opensLoads() ? -1 : undefined" :data-lane-sum="lanes.opensLoads() ? cell.unit : undefined" :data-over="cell.load > capacity! || undefined" :data-later="cell.later !== undefined || undefined"
        :style="{ '--at': cell.unit, '--size': 1, '--share': Math.min(1, cell.load / Math.max(capacity!, 1e-6)), '--fits': Math.min(1, capacity! / Math.max(cell.load, 1e-6)) }" :aria-label="sumLabel(cell)" :title="cell.load > capacity! ? lanes.loadText(cell.load, capacity) : cell.later?.label"
        @click="lanes.opensLoads() && lanes.openLoad(line.row, axis.timeAt(cell.unit), $event.currentTarget as HTMLElement)"
      >
        <Icon v-if="cell.mark" name="triangle-exclamation-point" size="sm" /><span v-if="cell.text">{{ cell.text }}</span>
      </component>
    </div>

    <div v-if="lanes.columns().length > 0" class="ui-lanes__values">
      <div v-for="column in lanes.columns()" :key="column.key" class="ui-lanes__value" role="gridcell" :data-wrong="lanes.valueOf(line, column).wrong || undefined" :data-most="lanes.valueOf(line, column).share === 1 || undefined">{{ lanes.valueOf(line, column).text }}<i v-if="lanes.valueOf(line, column).share !== undefined" aria-hidden="true" :style="{ '--share': lanes.valueOf(line, column).share }" /></div>
    </div>
  </div>
</template>

<style scoped src="./LanesRow.css"></style>
