<script setup lang="ts">
// FacetControl: FacetFilter inside its FilterBar. On a wide bar the button with the menu, on a narrow
// one a row per facet in the sheet; the chips stand in the bar either way.
import { computed, nextTick, ref, shallowReactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import FilterChip from '../../FilterBar/FilterChip.vue'
import FilterRow from '../../FilterBar/FilterRow.vue'
import { useFilterBar } from '../../FilterBar/bar'
import Icon from '../../Icon/Icon.vue'
import Popover from '../../Popover/Popover.vue'
import FacetMenu from './FacetMenu.vue'
import FacetPane from './FacetPane.vue'
import { isSet, valueLabel, valuesText, verbOf, withClause, type FacetClause } from './facets'
import { useFacetValues, type FacetSourceProps } from './useFacetValues'

const props = defineProps<FacetSourceProps>()
const emit = defineEmits<{ 'update:modelValue': [clauses: FacetClause[]] }>()

const { t, locale } = useI18n()
const bar = useFilterBar()!
const values = useFacetValues(props)
const opened = ref(false)
/** The facets whose values are to be excluded: that holds while the last one is taken out and another ticked, until the menu or the sheet closes. */
const excluding = shallowReactive(new Set<string>())
watch([opened, bar.opened], (open) => { if (!open.includes(true)) excluding.clear() })
const active = ref(props.facets[0]?.key ?? '')
const menu = ref<InstanceType<typeof FacetMenu> | null>(null)
const rows = ref<InstanceType<typeof FilterRow>[]>([])

const chips = computed(() => props.modelValue.flatMap((clause) => {
  const facet = props.facets.find(({ key }) => key === clause.key)
  if (!facet || !isSet(clause)) return []
  const words = `${verbOf(clause, t)} ${valuesText(facet, clause, t, locale.value)}`.trim()
  return [{ facet, clause, words, all: clause.values.length > 3 ? clause.values.map((value) => valueLabel(facet, value)).join(', ') : undefined }]
}))
/** One facet alone says itself what is asked for. */
const name = computed(() => (props.facets.length === 1 ? props.facets[0]!.label : t('ui.filters')))
const change = (clause: FacetClause): void => emit('update:modelValue', withClause(props.modelValue, clause))
const remove = (key: string): void => change({ key, values: [] })
bar.join({ words: () => chips.value.map(({ facet, words }) => `${facet.label} ${words}`), clear: () => emit('update:modelValue', []) })

/** In the sheet the name stands at the other end of the row: "Germany or Austria", "is not Germany". */
const wordsOf = (key: string): string | undefined => {
  const chip = chips.value.find(({ facet }) => facet.key === key)
  return chip && (chip.clause.negate ? chip.words : valuesText(chip.facet, chip.clause, t, locale.value))
}

/** Opens the filters, at a facet if one is named. */
function open(key?: string): void {
  if (key) active.value = key
  if (bar.narrow.value) {
    const row = rows.value[props.facets.findIndex((facet) => facet.key === key)]
    return row ? row.open() : bar.open()
  }
  opened.value = true
  if (key) void nextTick(() => menu.value?.focus())
}
defineExpose({ open })
</script>

<template>
  <template v-if="bar.narrow.value">
    <FilterRow v-for="facet in facets" :id="facet.key" :key="facet.key" ref="rows" :name="facet.label" :value="wordsOf(facet.key)" set :data-facet="facet.key">
      <FacetPane class="ui-facet-filter__page" :facet="facet" :clauses="modelValue" :values="values" :excluding="excluding" @change="change" @vue:unmounted="values.rest" />
    </FilterRow>
  </template>
  <Popover v-else v-model="opened" :label="name" @close="values.rest">
    <template #trigger="{ toggle, expanded }">
      <Button data-action="filter" v-bind="expanded" @click="toggle"><template #icon><Icon name="funnel" /></template>{{ name }}</Button>
    </template>
    <FacetMenu v-if="opened" ref="menu" v-model:active="active" :facets="facets" :clauses="modelValue" :values="values" :excluding="excluding" :found="bar.found.value" :old="bar.old.value" @change="change" />
  </Popover>
  <Teleport v-if="bar.chips.value" :to="bar.chips.value">
    <FilterChip v-for="{ facet, words, all } in chips" :key="facet.key" :data-facet="facet.key" :name="facet.label" :words="words" :title="all" @open="open(facet.key)" @remove="remove(facet.key)" />
  </Teleport>
</template>

<style scoped>
/* On a page of the sheet its words stand on the edge of the sheet. */
.ui-facet-filter__page { margin-inline: calc(-1 * var(--ui-space-3)); }
.ui-facet-filter__page :deep(.ui-option-list__rows) { max-height: none; }
/* From the bottom the sheet has one height for every page. The page fills it down to the foot: what is done with all of a list stands at its end, also before the values are there. */
@media (max-width: 48rem) { .ui-facet-filter__page { min-height: calc(var(--ui-filter-page-h) - var(--ui-sticky-bottom)); } }
/* A long list is scrolled in it, its search and its end stay in reach. */
.ui-facet-filter__page :deep(:is(.ui-option-list__search, .ui-facet-pane__foot)) { position: sticky; inset-block: var(--ui-sticky-top) var(--ui-sticky-bottom); z-index: 1; background: var(--ui-raised); }
</style>
