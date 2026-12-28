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
import { byStart, type Line, type Shown } from './lanes'
import { loadsIn } from './rules'

const props = defineProps<{ lines: readonly Line[]; label: string; heading?: string | undefined; now: number; narrow: boolean; selected?: string | undefined; marked?: ReadonlySet<string> | undefined; /** The rows scroll in it, the head stays. */ height?: string | undefined; loading: boolean }>()
defineEmits<{ lanes: [] }>()
const lanes = inject(lanesKey)!
const { axis, words } = lanes
const { t } = words

const groups = computed(() => props.lines.map((line) => ({ line, items: byStart(line.items) })))
/** A row that is one bar of the same name is one line: nobody reads a name twice. */
const single = (line: Line, items: readonly Shown[]): boolean => items.length === 1 && line.row.error === undefined && items[0]!.item.label === line.row.label
/** The days on which a row has more to do than it can. */
const over = ({ row, items }: Line): string[] => (row.capacity === undefined ? [] : loadsIn(items, (id) => lanes.itemOf(id)?.item.load ?? 0, axis.value, lanes.calendar.value)
  .filter((cell) => cell.load > row.capacity!)
  .map((cell) => `${words.dates({ start: axis.value.timeAt(cell.unit), end: axis.value.timeAt(cell.unit) + 1, mark: false, days: axis.value.scale !== 'hours' })}: ${lanes.loadText(cell.load, row.capacity)}`))
function problems(shown: Shown): string[] {
  const conflict = lanes.conflicts.value.get(shown.id)
  return [...(shown.item.problem === undefined ? [] : [shown.item.problem]), ...(conflict ? [words.conflict(conflict, lanes)] : [])]
}
function notes(shown: Shown): string {
  const after = shown.after.filter((id) => lanes.itemOf(id)).map((id) => lanes.nameOf(id, shown.id))
  return [
    ...(shown.item.load === undefined ? [] : [lanes.loadText(shown.item.load)]), ...(shown.item.note === undefined ? [] : [shown.item.note]),
    ...(after.length === 0 ? [] : [t('ui.lanesAfter', { names: words.list(after) })]),
  ].join(', ')
}
/** Where in the whole time it lies, as a share of it; undefined outside of it. */
function share(shown: Shown): { '--from': string; '--long': string } | undefined {
  if (shown.end < axis.value.from || (shown.end === axis.value.from && !shown.early) || shown.start >= axis.value.to) return undefined
  const { at, size } = stand(shown, axis.value)
  return { '--from': `${(at / axis.value.units) * 100}%`, '--long': `${(size / axis.value.units) * 100}%` }
}
const here = computed(() => (props.now >= axis.value.from && props.now <= axis.value.to ? `${(axis.value.at(props.now) / axis.value.units) * 100}%` : undefined))
/** What lies ahead is the normal case and not said on every line of a phone. */
const news = (shown: Shown): boolean => (shown.item.state ?? 'planned') !== 'planned' || !!shown.item.fixed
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
      <tbody v-for="{ line, items } in loading ? [] : groups" :key="line.row.id" :data-lane-row="line.row.id">
        <tr v-if="!single(line, items)" class="ui-lanes-table__row" :data-selected="selected === line.row.id || undefined">
          <th scope="rowgroup" :colspan="4" :style="{ '--level': line.level - 1 }">
            <span class="ui-lanes-table__name">
              <button v-if="line.open !== undefined" type="button" class="ui-lanes-table__fold" :aria-expanded="line.open" :aria-label="lanes.opensRows() ? t(line.open ? 'ui.lanesFold' : 'ui.lanesUnfold', { row: line.row.label }) : undefined" @click="lanes.fold(line.row.id, !line.open)">
                <Icon name="chevron-right" size="sm" /><slot v-if="!lanes.opensRows()" name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot>
              </button>
              <button v-if="lanes.opensRows()" type="button" class="ui-lanes-table__open" @click="lanes.openRow(line.row)"><slot name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot></button>
              <slot v-else-if="line.open === undefined" name="label" :row="line.row" :level="line.level">{{ line.row.label }}</slot>
              <span v-if="line.row.note && !$slots.label" class="ui-lanes-table__quiet">{{ line.row.note }}</span>
            </span>
            <span v-if="line.row.error" class="ui-lanes-table__wrong" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ line.row.error }}<Button size="sm" variant="ghost" @click="lanes.retry(line.row.id)">{{ t('ui.retry') }}</Button></span>
            <span v-for="day in over(line)" :key="day" class="ui-lanes-table__notes ui-lanes-table__over" data-wrong><Icon name="triangle-exclamation-point" size="sm" />{{ day }}</span>
            <span v-if="!line.row.error && items.length === 0 && line.open === undefined" class="ui-lanes-table__quiet">{{ t('ui.lanesNone') }}</span>
          </th>
          <td v-for="column in lanes.columns()" :key="column.key" data-align="end">{{ line.row.values?.[column.key] }}</td>
          <td />
        </tr>
        <tr v-for="shown in items" :key="shown.id" class="ui-lanes-table__item" :data-selected="selected === shown.id || (single(line, items) && selected === line.row.id) || undefined" :data-back="(marked !== undefined && !marked.has(shown.id)) || undefined">
          <th scope="row" :style="{ '--level': single(line, items) ? line.level - 1 : line.level }">
            <button v-if="line.open !== undefined && single(line, items)" type="button" class="ui-lanes-table__fold" :aria-expanded="line.open" :aria-label="t(line.open ? 'ui.lanesFold' : 'ui.lanesUnfold', { row: line.row.label })" @click="lanes.fold(line.row.id, !line.open)"><Icon name="chevron-right" size="sm" /></button>
            <component :is="lanes.opens() ? 'button' : 'span'" :type="lanes.opens() ? 'button' : undefined" class="ui-lanes-table__open" @click="lanes.opens() && lanes.open(shown.item, line.row)"><Icon v-if="wrong(shown)" name="triangle-exclamation-point" size="sm" /><Icon v-else-if="shown.item.fixed" name="lock" size="sm" />{{ shown.item.label }}</component>
            <span v-if="notes(shown)" class="ui-lanes-table__notes">{{ notes(shown) }}</span>
            <span v-if="typeof shown.item.fixed === 'string'" class="ui-lanes-table__notes">{{ shown.item.fixed }}</span>
            <span v-for="problem in problems(shown)" :key="problem" class="ui-lanes-table__notes" data-wrong>{{ problem }}</span>
          </th>
          <td class="ui-lanes-table__when">{{ words.dates(shown) }}<span v-if="narrow && news(shown)" class="ui-lanes-table__also">{{ words.state(shown) }}</span>
            <span v-if="share(shown)" class="ui-lanes-table__track" aria-hidden="true"><i :data-state="shown.item.state ?? 'planned'" :data-mark="shown.mark || undefined" :data-wrong="wrong(shown) || undefined" :style="share(shown)" /><b v-if="here" :style="{ insetInlineStart: here }" /></span>
          </td>
          <td data-align="end" class="ui-lanes-table__length">{{ words.length(shown) }}</td>
          <td class="ui-lanes-table__state">{{ words.state(shown) }}</td>
          <td v-for="column in lanes.columns()" :key="column.key" data-align="end" :data-label="column.label">{{ single(line, items) ? line.row.values?.[column.key] : undefined }}</td>
          <td class="ui-lanes-table__end"><Menu v-if="lanes.menuOf(shown).length > 0" :items="lanes.menuOf(shown)" :label="t('ui.actionsFor', { row: shown.item.label })" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="./LanesTable.css"></style>
