<script setup lang="ts">
// FacetTicks: the values of one facet to tick, each with how many rows it would bring; a search
// over them when there are more than seven.
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { highlight } from '../../listbox'
import OptionList from '../../OptionList/OptionList.vue'
import { fewOptions, useOptions } from '../../OptionList/options'
import Skeleton from '../../Skeleton/Skeleton.vue'
import FacetFailed from './FacetFailed.vue'
import { toggleValue, type FacetClause, type FacetDefinition } from './facets'
import type { FacetValues } from './useFacetValues'

const props = defineProps<{ facet: FacetDefinition; clause: FacetClause; values: FacetValues }>()
const emit = defineEmits<{ change: [clause: FacetClause] }>()
const { t, locale } = useI18n()

props.values.read(props.facet.key)
const options = computed(() => props.values.of(props.facet.key))
const counts = computed(() => new Map(options.value.map(({ value, count }) => [value, count])))
const ticked = computed(() => props.clause.values)
const list = useOptions(reactive({ options: computed(() => options.value.map(({ value, label, icon, tone, avatar }) => ({ value, label, icon, tone, avatar }))) }), {
  values: () => ticked.value,
  take: ({ value }) => emit('change', toggleValue([props.clause], props.facet.key, String(value))[0] ?? { ...props.clause, values: [] }),
  several: true,
  standing: true,
})
onMounted(() => list.show())
/** The values came after the page was there: they fade in, or a page that is still on its way would show them in one frame. */
const late = ref(false)
watch(() => props.values.loading(props.facet.key), (loading) => { late.value = !loading })
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)

const rows = ref<InstanceType<typeof OptionList> | null>(null)
/** Somebody wants to go in while the values are still read: until they are here, or the focus is elsewhere. */
let waiting: Element | null = null
defineExpose({
  focus: () => {
    waiting = rows.value ? null : document.activeElement
    rows.value?.focus()
  },
})
watch(rows, (there) => {
  if (there && waiting !== null && document.activeElement === waiting) there.focus()
  waiting = null
}, { flush: 'post' })
</script>

<template>
  <div class="ui-facet-ticks" :aria-busy="values.old(facet.key) || undefined">
    <div v-if="values.loading(facet.key)" class="ui-facet-ticks__waiting" role="status" :aria-label="t('ui.loading')">
      <Skeleton v-for="width in ['58%', '74%', '46%', '66%']" :key="width" :width="width" />
    </div>
    <OptionList v-else-if="options.length > 0 || !values.error(facet.key)" ref="rows" class="ui-facet-ticks__list" :data-late="late || undefined" :list="list" :label="facet.label" several :keys="options.length > fewOptions ? 'search' : 'list'">
      <template #option="{ option }">
        <span class="ui-facet-ticks__label" :data-none="counts.get(String(option.value)) === 0 || undefined"><template v-for="(run, nth) in highlight(option.label, list.asked.value)" :key="nth"><mark v-if="run.match" class="ui-facet-ticks__match">{{ run.text }}</mark><template v-else>{{ run.text }}</template></template></span>
        <span v-if="counts.get(String(option.value)) !== undefined" class="ui-facet-ticks__count" :data-old="values.old(facet.key) || undefined">{{ number(counts.get(String(option.value))!) }}</span>
      </template>
    </OptionList>
    <FacetFailed v-if="values.error(facet.key)" class="ui-facet-ticks__failed" :known="options.length > 0" @retry="values.retry(facet.key)" />
  </div>
</template>

<style scoped>
.ui-facet-ticks { display: flex; flex: 1; flex-direction: column; min-height: 0; --ui-option-h: var(--ui-control-h-sm); font-size: var(--ui-text-sm); }
.ui-facet-ticks__waiting { display: grid; align-content: start; gap: var(--ui-space-4); padding: var(--ui-space-4); }
/* The quick one of a result that takes the place of a Skeleton. */
.ui-facet-ticks__list[data-late] { animation: ui-facet-ticks-late var(--ui-duration-fast) var(--ui-ease-out) backwards; }
@keyframes ui-facet-ticks-late { from { opacity: 0; } }
.ui-facet-ticks__label { flex: 1 1 0; min-width: 0; overflow-wrap: anywhere; }
/* A value that brings nothing stays in its place and steps back. */
.ui-facet-ticks__label[data-none] { color: var(--ui-muted); }
.ui-facet-ticks__match { background: none; color: inherit; font-weight: var(--ui-weight-semibold); }
.ui-facet-ticks__count { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
/* A number for another question steps back while its own is on the way, and only when that takes long. */
.ui-facet-ticks__count[data-old] { opacity: 0.4; transition-delay: var(--ui-loading-delay); }
.ui-facet-ticks__failed { padding: var(--ui-space-2) var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
