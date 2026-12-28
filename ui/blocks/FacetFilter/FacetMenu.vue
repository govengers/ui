<script setup lang="ts">
// FacetMenu: what the button of FacetFilter opens. At the left the facets, at the right the one that
// is chosen. The pane keeps its size, so nothing moves under the pointer when another facet is looked at.
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { moveActive } from '../../listbox'
import { isSet, type FacetClause, type FacetDefinition } from './facets'
import FacetPane from './FacetPane.vue'
import type { FacetValues } from './useFacetValues'

const props = defineProps<{ facets: readonly FacetDefinition[]; clauses: readonly FacetClause[]; values: FacetValues }>()
const emit = defineEmits<{ change: [clause: FacetClause] }>()
const active = defineModel<string>('active', { required: true })
const { t } = useI18n()
const id = useId()
const facet = computed(() => props.facets.find(({ key }) => key === active.value) ?? props.facets[0])
/** How many values are ticked; 1 for a time or an amount. */
const set = (key: string): number => {
  const clause = props.clauses.find((each) => each.key === key)
  return clause && isSet(clause) ? Math.max(1, clause.values.length) : 0
}

const pane = ref<InstanceType<typeof FacetPane> | null>(null)
const tabs = ref<HTMLElement | null>(null)
const focusPane = (): void => void nextTick(() => pane.value?.focus())
function onKeydown(event: KeyboardEvent): void {
  const at = props.facets.findIndex(({ key }) => key === active.value)
  const inward = event.key === (getComputedStyle(tabs.value!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
  const next = moveActive(at, props.facets.length, event.key)
  if (next === undefined && !inward) return
  event.preventDefault()
  if (inward) return focusPane()
  active.value = props.facets[next!]!.key
  tabs.value?.querySelectorAll<HTMLElement>('[role="tab"]')[next!]?.focus()
}
defineExpose({ focus: focusPane })
</script>

<template>
  <div class="ui-facet-menu" :data-single="facets.length === 1 || undefined">
    <div v-if="facets.length > 1" ref="tabs" class="ui-facet-menu__facets" role="tablist" aria-orientation="vertical" :aria-label="t('ui.filters')" @keydown="onKeydown">
      <button v-for="item in facets" :id="`${id}-${item.key}`" :key="item.key" type="button" role="tab" class="ui-facet-menu__facet" :aria-selected="item === facet" :aria-controls="`${id}-pane`" :tabindex="item === facet ? 0 : -1" :data-facet="item.key" @click="active = item.key">
        <span class="ui-facet-menu__label">{{ item.label }}</span><span v-if="set(item.key)" class="ui-facet-menu__set">{{ set(item.key) }}</span>
      </button>
    </div>
    <FacetPane v-if="facet" :id="`${id}-pane`" :key="facet.key" ref="pane" class="ui-facet-menu__pane" :role="facets.length > 1 ? 'tabpanel' : undefined" :aria-labelledby="facets.length > 1 ? `${id}-${facet.key}` : undefined" :facet="facet" :clauses="clauses" :values="values" @change="emit('change', $event)" />
  </div>
</template>

<style scoped>
.ui-facet-menu { display: grid; grid-template-columns: minmax(10rem, max-content) 20.5rem; min-height: 21rem; }
.ui-facet-menu[data-single] { grid-template-columns: 20.5rem; min-height: 0; }
/* Values fill the pane, however high a row is in a look; the pane is as high as the facets beside it and no higher. */
.ui-facet-menu:not([data-single]) > .ui-facet-menu__pane:has(.ui-facet-ticks) { height: 0; min-height: 100%; }
.ui-facet-menu:not([data-single]) > .ui-facet-menu__pane :deep(.ui-facet-ticks .ui-option-list__rows) { max-height: 100%; }
.ui-facet-menu__facets { display: flex; flex-direction: column; gap: var(--ui-border-width); max-width: 14rem; padding: var(--ui-space-1); border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-facet-menu__facet {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-3);
  min-height: var(--ui-control-h-sm);
  padding: 0 var(--ui-space-3);
  background: none;
  border: 0;
  border-radius: max(var(--ui-radius-sm), calc(var(--ui-radius-card) - var(--ui-space-1) - var(--ui-border-width)));
  color: inherit;
  font-size: var(--ui-text-sm);
  text-align: start;
}
.ui-facet-menu__facet[aria-selected="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
@media (hover: hover) {
  .ui-facet-menu__facet:hover:not([aria-selected="true"]) { background: var(--ui-surface-2); }
}
@media (forced-colors: active) {
  .ui-facet-menu__facet[aria-selected="true"] { background: Highlight; color: HighlightText; forced-color-adjust: none; }
}
.ui-facet-menu__facet:focus-visible { outline-offset: calc(var(--ui-border-width) * -2); }
.ui-facet-menu__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ui-facet-menu__set { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
[aria-selected="true"] > .ui-facet-menu__set { color: inherit; }
</style>
