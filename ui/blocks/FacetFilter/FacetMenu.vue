<script setup lang="ts">
// FacetMenu: what the button of FacetFilter opens. At the left the facets, at the right the one that
// is chosen. The menu is as large as the largest of them needs it, so nothing moves under the pointer when another one is looked at.
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { moveActive } from '../../listbox'
import { fewOptions } from '../../OptionList/options'
import { dayPresets } from '../RangePicker/range'
import { isSet, type FacetClause, type FacetDefinition } from './facets'
import FacetPane from './FacetPane.vue'
import type { FacetValues } from './useFacetValues'

const props = defineProps<{ facets: readonly FacetDefinition[]; clauses: readonly FacetClause[]; values: FacetValues; /** Whose values are to be excluded. */ excluding: Set<string>; /** "38 customers": what is left of the list, which lies under the menu. */ found?: string | undefined; /** That is the number of the question before. */ old?: boolean | undefined }>()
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

/** A search and as many rows as are seen of a long list; the two fields of a span take less than three. */
const [long, fields] = [8.8, 3]
/**
 * How many rows high the menu is: as the highest facet needs it, and a long list for one whose values nobody knows yet.
 * Said once, when it opens: what arrives later changes no height either.
 */
const height = Math.max(...props.facets.map(({ key, type, ranges, presets }) => {
  if (type === 'number') return (ranges ?? []).length + fields
  if (type === 'date') return (presets ?? dayPresets).length + fields
  const known = props.values.loading(key) ? Infinity : props.values.of(key).length
  return known > fewOptions ? long : known
}))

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
  <div class="ui-facet-menu" :style="{ '--_rows': height }" :data-single="facets.length === 1 || undefined">
    <div v-if="facets.length > 1" class="ui-facet-menu__side">
      <div ref="tabs" class="ui-facet-menu__facets" role="tablist" aria-orientation="vertical" :aria-label="t('ui.filters')" @keydown="onKeydown">
        <button v-for="item in facets" :id="`${id}-${item.key}`" :key="item.key" type="button" role="tab" class="ui-facet-menu__facet" :aria-selected="item === facet" :aria-controls="`${id}-pane`" :tabindex="item === facet ? 0 : -1" :data-facet="item.key" @click="active = item.key">
          <span class="ui-facet-menu__label">{{ item.label }}</span><span v-if="set(item.key)" class="ui-facet-menu__set">{{ set(item.key) }}</span>
        </button>
      </div>
      <p v-if="found" class="ui-facet-menu__found" role="status" :aria-busy="old || undefined"><span :data-old="old || undefined">{{ found }}</span></p>
    </div>
    <FacetPane v-if="facet" :id="`${id}-pane`" :key="facet.key" ref="pane" class="ui-facet-menu__pane" :role="facets.length > 1 ? 'tabpanel' : undefined" :aria-labelledby="facets.length > 1 ? `${id}-${facet.key}` : undefined" :facet="facet" :clauses="clauses" :values="values" :excluding="excluding" @change="emit('change', $event)" />
  </div>
</template>

<style scoped>
.ui-facet-menu { display: grid; grid-template-columns: minmax(10rem, max-content) 20.5rem; min-height: calc(var(--_rows) * var(--ui-control-h-sm) + 2 * var(--ui-space-1) + var(--ui-control-h) + var(--ui-border-width)); }
.ui-facet-menu[data-single] { grid-template-columns: 20.5rem; }
/* A long list is as high whatever is searched for, and higher where the facets beside it are: it goes on down to the foot. */
.ui-facet-menu__pane :deep(.ui-facet-ticks .ui-option-list__search ~ .ui-option-list__rows) { flex: 1 1 0; min-height: calc(var(--ui-option-h) * 7.55 + var(--ui-space-1)); max-height: 100%; }
.ui-facet-menu__side { display: flex; flex-direction: column; max-width: 14rem; border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.ui-facet-menu__facets { display: flex; flex-direction: column; gap: var(--ui-border-width); padding: var(--ui-space-1); }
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
/* On the line of the foot across from it. */
.ui-facet-menu__found { display: flex; align-items: center; min-height: var(--ui-control-h); margin-block: auto 0; padding-inline: calc(var(--ui-space-3) + var(--ui-space-1)); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); font-variant-numeric: tabular-nums; }
.ui-facet-menu__found > span { transition: opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-facet-menu__found > [data-old] { opacity: 0.4; transition-delay: var(--ui-loading-delay); }
.ui-facet-menu__label { min-width: 0; padding-block: var(--ui-space-1); overflow-wrap: anywhere; line-height: var(--ui-leading-tight); }
.ui-facet-menu__set { color: var(--ui-muted); font-variant-numeric: tabular-nums; }
[aria-selected="true"] > .ui-facet-menu__set { color: inherit; }
</style>
