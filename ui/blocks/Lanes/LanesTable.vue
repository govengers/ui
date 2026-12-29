<script setup lang="ts">
// LanesTable: the same rows and dates as a table. What a phone shows, what a screen reader reads best, and
// what one copies from. Every row has the same menu as its bar.
import { computed, inject } from 'vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import Menu from '../../Menu/Menu.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { lanesKey } from './context'
import { stand } from './drawn'
import { byStart, isWithin, type Line, type Shown } from './lanes'
import { loadsIn } from './rules'

const props = defineProps<{ lines: readonly Line[]; label: string; heading?: string | undefined; now: number; narrow: boolean; selected?: string | undefined; marked?: ReadonlySet<string> | undefined; /** The rows scroll in it, the head stays. */ height?: string | undefined; loading: boolean; /** Why the last move was not made; here no card says it. */ refusal?: { id: string; text: string } | undefined }>()
defineEmits<{ lanes: [] }>()
const lanes = inject(lanesKey)!
const { axis, words } = lanes
const { t } = words

const elapsed = computed(() => axis.value.scale === 'elapsed')
/** `all`: what stands in one line. A row that is folded has what is in it there; in a measured run one that folds has the bars of its rows over again, and each has its own under it. */
const groups = computed(() => props.lines.map((line) => {
  const items = byStart(line.items.filter((item) => isWithin(item, axis.value)))
  const isOne = elapsed.value ? line.open !== undefined && items.length > 1 : line.open === false && items.length > 0 && !single(line, items)
  return isOne ? { line, items: [], all: items } : { line, items, all: [] }
}))
/** From the first one to the last. */
function wholeOf(all: readonly Shown[]): Parameters<typeof words.dates>[0] {
  const last = all.reduce((one, other) => (other.end > one.end ? other : one))
  return { start: Math.min(...all.map(({ start }) => start)), end: last.end, mark: false, days: all.every(({ days }) => days), ...(last.early ? { early: true } : {}) }
}
/** How long all of them took: "2h 39m". In a plan, how long it is from the first to the last. */
const longOf = (all: readonly Shown[]): string => (elapsed.value ? words.span(all.reduce((sum, { start, end }) => sum + end - start, 0)) : words.length(wholeOf(all)))
/** How many are how: "1 running, 2 planned". The normal case is left out in a run, and on every line of a phone: "32 failed". */
function newsOf(all: readonly Shown[]): string {
  const normal = elapsed.value ? 'done' : props.narrow ? 'planned' : undefined
  const counts = new Map<string, number>()
  for (const shown of all) if ((shown.item.state ?? 'planned') !== normal) counts.set(words.state(shown), (counts.get(words.state(shown)) ?? 0) + 1)
  return counts.size === 1 && normal === undefined ? [...counts.keys()][0]! : [...counts].map(([state, n]) => `${n}\u00a0${state.toLocaleLowerCase(words.locale.value)}`).join(', ')
}
const rangeOf = (all: readonly Shown[]): string => words.dates(wholeOf(all))
const isBack = (items: readonly Shown[]): boolean | undefined => (props.marked !== undefined && !items.some(({ id }) => props.marked!.has(id))) || undefined
/** A row that is one bar of the same name is one line: nobody reads a name twice. */
const single = (line: Line, items: readonly Shown[]): boolean => items.length === 1 && !line.row.away?.length && line.row.error === undefined && items[0]!.item.label === line.row.label
/** The days on which a row has more to do than it can. */
const over = ({ row }: Line): { at: number; text: string }[] => (row.capacity === undefined ? [] : loadsIn(lanes.summed(row), (id) => lanes.itemOf(id)?.item.load ?? 0, axis.value, lanes.calendar.value)
  .filter((cell) => cell.load > row.capacity!)
  .map((cell) => ({ at: axis.value.timeAt(cell.unit), text: `${words.dates({ start: axis.value.timeAt(cell.unit), end: axis.value.timeAt(cell.unit) + 1, mark: false, days: axis.value.scale !== 'hours' })}: ${lanes.loadText(cell.load, row.capacity)}` })))
function problems(shown: Shown): string[] {
  return [...(shown.item.problem === undefined ? [] : [shown.item.problem]), ...(lanes.conflicts.value.get(shown.id) ?? []).map((each) => words.conflict(each, lanes))]
}
function notes(shown: Shown): string {
  const after = shown.after.filter((id) => lanes.itemOf(id)).map((id) => lanes.nameOf(id, shown.id))
  return [
    ...(shown.item.load === undefined ? [] : [lanes.loadText(shown.item.load)]), ...(shown.item.note === undefined ? [] : [shown.item.note]),
    ...(after.length === 0 ? [] : [t('ui.lanesAfter', { names: words.list(after) })]), ...(lanes.spareText(shown.id) === '' || lanes.columns().some((column) => column.of === 'spare') ? [] : [lanes.spareText(shown.id)]),
  ].join(', ')
}
/** "12:15 AM" stays on one line. */
const glued = (text: string): string => text.replace(/(\d) (?=[AP]M\b)/g, '$1\u00a0')
/** Where in the whole time it lies, as a share of it; undefined outside of it. */
function share(shown: Shown): { '--from': string; '--long': string } | undefined {
  if (!isWithin(shown, axis.value)) return undefined
  const { at, size } = stand(shown, axis.value)
  return { '--from': `${(at / axis.value.units) * 100}%`, '--long': `${(size / axis.value.units) * 100}%` }
}
const here = computed(() => (props.now >= axis.value.from && props.now <= axis.value.to ? `${(axis.value.at(props.now) / axis.value.units) * 100}%` : undefined))
/** The normal case is not said on every line of a phone: in a plan what lies ahead, in a run what is done. */
const news = (shown: Shown): boolean => (shown.item.state ?? 'planned') !== (elapsed.value ? 'done' : 'planned') || !!shown.item.fixed
/** Without the column for it a phone says of a step how long it took; of a plan, when it is. */
function when(shown: Shown): string {
  if (!props.narrow || !elapsed.value || shown.mark) return words.dates(shown)
  // What begins with the run has nothing before it.
  return shown.start - axis.value.from < 1000 ? words.length(shown) : t('ui.lanesLongFrom', { length: words.length(shown), from: words.short(shown.start, false) })
}
/** The one figure of a measured run stands at the end of the first line, for one step as for a step of many. */
const figure = computed(() => (elapsed.value && lanes.columns().length === 1) || undefined)
/** Several of one name in a row, the runs of a step: which one it is, said to who cannot see the line it stands in. */
const named = (line: Line, shown: Shown): string | undefined => (line.items.some((item) => item !== shown && item.item.label === shown.item.label) ? [shown.item.label, words.dates(shown), words.length(shown), words.state(shown)].join(', ') : undefined)
const wrong = (shown: Shown): boolean => shown.item.problem !== undefined || lanes.conflicts.value.has(shown.id)
</script>

<template>
  <div class="ui-lanes-table" :data-narrow="narrow || undefined" :data-scrolls="height !== undefined || undefined" :style="{ maxBlockSize: height }">
    <table>
      <caption class="ui-visually-hidden">{{ label }}</caption>
      <thead>
        <tr>
          <th scope="col">{{ heading }}</th><th scope="col" class="ui-lanes-table__range"><span>{{ t('ui.lanesWhen') }}</span>{{ words.range() }}</th><th scope="col" data-align="end">{{ t('ui.lanesLength') }}</th><th scope="col">{{ t('ui.lanesState') }}</th>
          <th v-for="column in lanes.columns()" :key="column.key" scope="col" data-align="end">{{ column.label }}</th>
          <th scope="col" class="ui-lanes-table__end"><Button size="sm" variant="ghost" :label="t('ui.lanesAsLanes')" data-lanes-swap @click="$emit('lanes')"><template #icon><Icon name="chart-no-axes-gantt" /></template></Button></th>
        </tr>
      </thead>
      <tbody v-if="loading">
        <tr v-for="({ line }, index) in groups" :key="line.row.id" class="ui-lanes-table__item">
          <th scope="row" :style="{ '--level': line.level - 1 }"><Skeleton v-if="line.row.label === ''" width="8rem" /><template v-else>{{ line.row.label }}</template></th>
          <td class="ui-lanes-table__when"><Skeleton :width="`${40 + (index % 4) * 12}%`" /></td><td /><td /><td v-for="column in lanes.columns()" :key="column.key" /><td />
        </tr>
      </tbody>
      <tbody v-for="{ line, items, all } in loading ? [] : groups" :key="line.row.id" :data-lane-row="line.row.id">
        <tr v-if="!single(line, items)" class="ui-lanes-table__row" :data-selected="selected === line.row.id || all.some(({ id }) => id === selected) || undefined" :data-back="all.length > 0 ? isBack(all) : undefined">
          <th scope="rowgroup" :colspan="all.length > 0 ? 1 : 4" :style="{ '--level': line.level - 1 }">
            <span class="ui-lanes-table__name">
              <button v-if="line.open !== undefined" type="button" class="ui-lanes-table__fold" :aria-expanded="line.open" :aria-label="lanes.opensRows() ? t(line.open ? 'ui.lanesFold' : 'ui.lanesUnfold', { row: line.row.label }) : undefined" @click="lanes.fold(line.row.id, !line.open)">
                <Icon name="chevron-right" size="sm" /><slot v-if="!lanes.opensRows()" name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot>
              </button>
              <button v-if="lanes.opensRows()" type="button" class="ui-lanes-table__open" @click="lanes.openRow(line.row)"><slot name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot></button>
              <slot v-else-if="line.open === undefined" name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot>
              <span v-if="line.row.note && !$slots.label" class="ui-lanes-table__quiet">{{ line.row.note }}</span>
            </span>
            <span v-if="line.row.error" class="ui-lanes-table__wrong" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ line.row.error }}<Button size="sm" variant="ghost" @click="lanes.retry(line.row.id)">{{ t('ui.retry') }}</Button></span>
            <span v-for="day in over(line)" :key="day.at" class="ui-lanes-table__notes ui-lanes-table__over" data-wrong><Icon name="triangle-exclamation-point" size="sm" /><button v-if="lanes.opensLoads()" type="button" class="ui-lanes-table__open" @click="lanes.openLoad(line.row, day.at, $event.currentTarget as HTMLElement)">{{ day.text }}</button><template v-else>{{ day.text }}</template></span>
            <span v-for="away in words.aways(line.row)" :key="away" class="ui-lanes-table__notes">{{ away }}</span>
            <span v-for="problem in all.flatMap(problems)" :key="problem" class="ui-lanes-table__notes" data-wrong>{{ problem }}</span>
            <span v-if="!line.row.error && items.length === 0 && line.open === undefined" class="ui-lanes-table__quiet">{{ t('ui.lanesNone') }}</span>
          </th>
          <template v-if="all.length > 0">
            <td class="ui-lanes-table__when">{{ narrow && elapsed ? [longOf(all), newsOf(all)].filter(Boolean).join(', ') : glued(rangeOf(all)) }}<span v-if="narrow && !elapsed && newsOf(all)" class="ui-lanes-table__also">{{ newsOf(all) }}</span>
              <span class="ui-lanes-table__track" aria-hidden="true"><i v-for="shown in all" :key="shown.id" :data-state="shown.item.state ?? 'planned'" :data-mark="shown.mark || undefined" :data-wrong="wrong(shown) || undefined" :data-back="isBack([shown])" :style="share(shown)" /><b v-if="here" :style="{ insetInlineStart: here }" /></span>
            </td>
            <td data-align="end" class="ui-lanes-table__length">{{ longOf(all) }}</td>
            <td class="ui-lanes-table__state">{{ newsOf(all) || words.state(all[0]!) }}</td>
          </template>
          <td v-for="column in lanes.columns()" :key="column.key" data-align="end" :data-wrong="lanes.valueOf(line, column).wrong || undefined">{{ lanes.valueOf(line, column).text }}</td>
          <td />
        </tr>
        <tr v-for="shown in items" :key="shown.id" class="ui-lanes-table__item" :data-selected="selected === shown.id || (single(line, items) && selected === line.row.id) || undefined" :data-back="isBack([shown])">
          <th scope="row" :style="{ '--level': single(line, items) ? line.level - 1 : line.level }">
            <button v-if="line.open !== undefined && single(line, items)" type="button" class="ui-lanes-table__fold" :aria-expanded="line.open" :aria-label="t(line.open ? 'ui.lanesFold' : 'ui.lanesUnfold', { row: line.row.label })" @click="lanes.fold(line.row.id, !line.open)"><Icon name="chevron-right" size="sm" /></button>
            <component :is="lanes.opens() ? 'button' : 'span'" :type="lanes.opens() ? 'button' : undefined" class="ui-lanes-table__open" :data-lane-item="shown.id" :aria-label="lanes.opens() ? named(line, shown) : undefined" @click="lanes.opens() && lanes.open(shown.item, line.row)"><Icon v-if="wrong(shown)" name="triangle-exclamation-point" size="sm" /><Icon v-else-if="shown.item.fixed" name="lock" size="sm" />{{ shown.item.label }}</component>
            <span v-if="notes(shown)" class="ui-lanes-table__notes">{{ notes(shown) }}</span>
            <span v-if="typeof shown.item.fixed === 'string'" class="ui-lanes-table__notes">{{ shown.item.fixed }}</span>
            <span v-for="problem in problems(shown)" :key="problem" class="ui-lanes-table__notes" data-wrong>{{ problem }}</span>
            <span v-if="refusal?.id === shown.id" class="ui-lanes-table__notes ui-lanes-table__over" data-wrong role="alert"><Icon name="ban" size="sm" />{{ refusal.text }}</span>
          </th>
          <td class="ui-lanes-table__when">{{ glued(when(shown)) }}<span v-if="narrow && news(shown)" class="ui-lanes-table__also">{{ words.state(shown) }}</span>
            <span v-if="share(shown)" class="ui-lanes-table__track" aria-hidden="true"><i :data-state="shown.item.state ?? 'planned'" :data-mark="shown.mark || undefined" :data-wrong="wrong(shown) || undefined" :style="share(shown)" /><b v-if="here" :style="{ insetInlineStart: here }" /></span>
          </td>
          <td data-align="end" class="ui-lanes-table__length">{{ words.length(shown) }}</td>
          <td class="ui-lanes-table__state">{{ words.state(shown) }}</td>
          <td v-for="column in lanes.columns()" :key="column.key" data-align="end" :data-label="column.label" :data-figure="figure">{{ single(line, items) ? lanes.valueOf(line, column).text : undefined }}</td>
          <td class="ui-lanes-table__end" :data-lane-menu="shown.id"><Menu v-if="lanes.menuOf(shown).length > 0" :items="lanes.menuOf(shown)" :label="t('ui.actionsFor', { row: lanes.calledFor(shown) })" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./LanesTable.css"></style>
