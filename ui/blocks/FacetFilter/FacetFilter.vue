<script setup lang="ts">
// FacetFilter (D31): narrows a list by the values its rows have, by a time and by an amount. One button
// opens every facet with live counts that ignore the facet's own choice; what is set stands beside it as
// chips. OR inside a facet, AND across facets, "is not" for a facet whose values are excluded. The page turns
// the clauses into its list's filter with toFilterDocument (facets.ts).
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAddress } from '../../address'
import { dayOf, firstWeekday } from '../../dates'
import { useFilterBar } from '../../FilterBar/bar'
import FilterBar from '../../FilterBar/FilterBar.vue'
import { useNow } from '../../now'
import { calendarRange } from '../RangePicker/range'
import FacetControl from './FacetControl.vue'
import { fromQuery, patchOf, toQuery, type FacetClause } from './facets'
import type { FacetSourceProps } from './useFacetValues'

const props = defineProps<FacetSourceProps & {
  /** Without a FilterBar around it: how many records are left, said in the menu and on the button that closes the sheet. */
  total?: number | null | undefined
  /** What is counted, in the form that fits `total`: "customers". */
  noun?: string | undefined
  /** `total` is that of the question before, `stale` of a live list: it pales until the new one is here. */
  old?: boolean | undefined
  /** Keep the clauses in the address and follow it: `?status=active,onHold`, `?tags.not=trial`, `?created=thisMonth`, `?revenue=1000..5000`. */
  syncQuery?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [clauses: FacetClause[]] }>()

const { locale } = useI18n()
/** Without a bar around it, it is one by itself. */
const bar = useFilterBar()
const control = ref<InstanceType<typeof FacetControl> | null>(null)
defineExpose({
  /** Opens the filters, at a facet if one is named. */
  open: (key?: string) => control.value?.open(key),
})
const bound = computed(() => {
  const { syncQuery: _, total: __, noun: ___, old: ____, ...own } = props
  return { ...own, 'onUpdate:modelValue': (clauses: FacetClause[]) => emit('update:modelValue', clauses) }
})

if (props.syncQuery) {
  if (import.meta.env.DEV) {
    const taken = props.facets.map(({ key }) => key).filter((key) => ['search', 'sort', 'page', 'size', 'item'].includes(key))
    if (taken.length > 0) console.error(`FacetFilter: ${taken.join(', ')} stands in the address for the list or the open record already, so opening one would filter the list. Give the facet another key: ui/blocks/FacetFilter/FacetFilter.md`)
  }
  const { query, write } = useAddress()
  const read = (): FacetClause[] => fromQuery(query.value, props.facets, firstWeekday(locale.value))
  // The address has the facets in the order of their definitions, the chips in the order they were set.
  const text = (clauses: readonly FacetClause[]): string => JSON.stringify(Object.entries(toQuery(clauses)).sort())
  // The address wins on load when it names a facet; one without means the initial v-model.
  if (read().length > 0) emit('update:modelValue', read())
  watch(() => text(read()), (now) => {
    if (now !== text(props.modelValue)) emit('update:modelValue', read())
  })
  watch(() => props.modelValue, (clauses) => write(patchOf(clauses, props.facets)))
}

// "This month" is another month after midnight of the 31st: a list that stays open goes along.
const now = useNow()
watch(() => dayOf(now.value), (today) => {
  const moved = props.modelValue.map((clause) => (clause.days?.calendar ? { ...clause, days: calendarRange(clause.days.calendar, today, firstWeekday(locale.value)) } : clause))
  if (moved.some(({ days }, index) => days?.from !== props.modelValue[index]?.days?.from || days?.to !== props.modelValue[index]?.days?.to)) emit('update:modelValue', moved)
})
</script>

<template>
  <FacetControl v-if="bar" ref="control" v-bind="bound" />
  <FilterBar v-else class="ui-facet-filter" :total="total" :noun="noun" :old="old" :only="facets.length === 1 ? { id: facets[0]!.key, name: facets[0]!.label } : undefined"><FacetControl ref="control" v-bind="bound" /></FilterBar>
</template>
