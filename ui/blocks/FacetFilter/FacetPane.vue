<script setup lang="ts">
// FacetPane: one facet to set, beside its neighbours in the menu or alone on a page of the sheet.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import { isSet, type FacetClause, type FacetDefinition } from './facets'
import FacetSpan from './FacetSpan.vue'
import FacetTicks from './FacetTicks.vue'
import type { FacetValues } from './useFacetValues'

const props = defineProps<{ facet: FacetDefinition; clauses: readonly FacetClause[]; values: FacetValues }>()
const emit = defineEmits<{ change: [clause: FacetClause] }>()
const { t } = useI18n()
const clause = computed<FacetClause>(() => props.clauses.find(({ key }) => key === props.facet.key) ?? { key: props.facet.key, values: [] })
const ticks = computed(() => (props.facet.type ?? 'values') === 'values')
/** Values that did not come leave nothing to exclude or to clear. */
const nothing = computed(() => ticks.value && !isSet(clause.value) && props.values.of(props.facet.key).length === 0)
const content = ref<{ focus: () => void } | null>(null)
defineExpose({ focus: () => content.value?.focus() })
</script>

<template>
  <div class="ui-facet-pane">
    <FacetTicks v-if="ticks" ref="content" :facet="facet" :clause="clause" :values="values" @change="emit('change', $event)" />
    <FacetSpan v-else ref="content" :facet="facet" :clause="clause" @change="emit('change', $event)" />
    <div v-if="!nothing" class="ui-facet-pane__foot">
      <Checkbox v-if="ticks" class="ui-facet-pane__not" :label="t('ui.excludeThese')" :model-value="Boolean(clause.negate)" :disabled="!isSet(clause)" @update:model-value="emit('change', { ...clause, negate: Boolean($event) })" />
      <Button variant="ghost" size="sm" class="ui-facet-pane__clear" :disabled="!isSet(clause)" @click="emit('change', { key: facet.key, values: [] })">{{ t('ui.clear') }}</Button>
    </div>
  </div>
</template>

<style scoped>
.ui-facet-pane { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.ui-facet-pane__foot { display: flex; flex: none; align-items: center; justify-content: space-between; min-height: var(--ui-control-h); margin-block-start: auto; padding-inline: var(--ui-space-3) var(--ui-space-1); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); }
/* Its words under those of the values. */
.ui-facet-pane__not { gap: var(--ui-space-2); }
.ui-facet-pane__clear { margin-inline-start: auto; }
</style>
