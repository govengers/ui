<script setup lang="ts">
// FacetPane: one facet to set, beside its neighbours in the menu or alone on a page of the sheet.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import { goOnAt } from '../../focus'
import { isSet, type FacetClause, type FacetDefinition } from './facets'
import FacetSpan from './FacetSpan.vue'
import FacetTicks from './FacetTicks.vue'
import type { FacetValues } from './useFacetValues'

const props = defineProps<{ facet: FacetDefinition; clauses: readonly FacetClause[]; values: FacetValues }>()
const emit = defineEmits<{ change: [clause: FacetClause] }>()
const { t } = useI18n()
const found = computed(() => props.clauses.find(({ key }) => key === props.facet.key))
/** "Exclude these" holds while the last value is taken out and another one ticked. A clause without values cannot say it. */
const excluding = ref(Boolean(found.value?.negate))
watch(found, (now) => { if (now) excluding.value = Boolean(now.negate) })
const clause = computed<FacetClause>(() => found.value ?? { key: props.facet.key, values: [], negate: excluding.value || undefined })
function change(next: FacetClause): void {
  excluding.value = Boolean(next.negate)
  emit('change', next)
}
const rests = computed(() => !isSet(clause.value) && !excluding.value)
const ticks = computed(() => (props.facet.type ?? 'values') === 'values')
const pane = ref<HTMLElement | null>(null)
const content = ref<{ focus: () => void } | null>(null)
defineExpose({ focus: () => content.value?.focus() })
/** The button goes with what it cleared. */
function clear(): void {
  change({ key: props.facet.key, values: [] })
  void nextTick(() => goOnAt(pane.value?.firstElementChild))
}
</script>

<template>
  <div ref="pane" class="ui-facet-pane">
    <FacetTicks v-if="ticks" ref="content" :facet="facet" :clause="clause" :values="values" @change="change" />
    <FacetSpan v-else ref="content" :facet="facet" :clause="clause" @change="change" />
    <!-- With nothing set there is nothing to exclude and nothing to clear; its room is kept, so nothing moves with the first tick. -->
    <div class="ui-facet-pane__foot" :data-rest="rests || undefined">
      <Checkbox v-if="ticks" class="ui-facet-pane__not" :label="t('ui.excludeThese')" :model-value="Boolean(clause.negate)" @update:model-value="change({ ...clause, negate: Boolean($event) })" />
      <Button variant="ghost" size="sm" class="ui-facet-pane__clear" @click="clear">{{ t('ui.clear') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-facet-pane { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.ui-facet-pane__foot { display: flex; flex: none; align-items: center; justify-content: space-between; min-height: var(--ui-control-h); margin-block-start: auto; padding-inline: var(--ui-space-3) var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
.ui-facet-pane__foot[data-rest] > * { visibility: hidden; }
/* Under a few values the line goes, too; a long list fades towards it. */
.ui-facet-pane:not(:has(.ui-option-list__search)) > .ui-facet-pane__foot[data-rest] { border-color: transparent; }
/* Its words under those of the values. */
.ui-facet-pane__not { gap: var(--ui-space-2); }
.ui-facet-pane__clear { margin-inline-start: auto; }
</style>
