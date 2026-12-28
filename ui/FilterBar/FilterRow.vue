<script setup lang="ts">
// FilterRow: one line in the sheet of a FilterBar, "Status: active or on hold", and the page it opens
// there. Only one of the two is drawn; outside a narrow bar nothing is.
import { computed, useId } from 'vue'
import Icon from '../Icon/Icon.vue'
import { useFilterBar } from './bar'

const props = defineProps<{
  name: string
  /** What is set, in words. */
  value?: string | undefined
  /** Set by the person, not only what it starts with: the value stands out. */
  set?: boolean | undefined
  /** The order, the columns: it narrows nothing, so its page is closed with "Done" and not with "Show 38 customers". */
  tool?: boolean | undefined
  /** Names its page, for `only` of the FilterBar. */
  id?: string | undefined
}>()
defineSlots<{ default: () => unknown }>()

const bar = useFilterBar()
const own = useId()
const id = computed(() => props.id ?? own)
const page = computed(() => bar?.page.value)
const open = (): void => bar?.open({ id: id.value, name: props.name, tool: props.tool })
defineExpose({ open })
</script>

<template>
  <button v-if="bar && !page" type="button" class="ui-filter-row" :data-row="id" @click="open">
    <span class="ui-filter-row__name">{{ name }}</span>
    <span v-if="value" class="ui-filter-row__value" :data-set="set || undefined">{{ value }}</span>
    <Icon name="chevron-right" size="sm" class="ui-filter-row__on" />
  </button>
  <div v-else-if="page?.id === id" class="ui-filter-row__page ui-turn" data-turn="next"><slot /></div>
</template>

<style scoped>
.ui-filter-row {
  display: flex;
  align-items: center;
  gap: var(--ui-space-3);
  width: 100%;
  min-height: var(--ui-control-h-lg);
  padding: var(--ui-space-2) 0;
  background: none;
  border: 0;
  border-block-end: var(--ui-border-width) solid var(--ui-divider);
  color: inherit;
  font-size: var(--ui-text-md);
  text-align: start;
}
.ui-filter-row__name { flex: 0 1 auto; min-width: 6ch; overflow-wrap: anywhere; line-height: var(--ui-leading-tight); }
/* A long one takes a second line; what still has no room is on the page it leads to. */
.ui-filter-row__value { display: -webkit-box; flex: 1; min-width: 0; overflow: hidden; color: var(--ui-muted); line-height: var(--ui-leading-tight); text-align: end; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.ui-filter-row__value[data-set] { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.ui-filter-row__on { flex: none; margin-inline-start: auto; color: var(--ui-muted); }
.ui-filter-row__value + .ui-filter-row__on { margin-inline-start: 0; }
[dir="rtl"] .ui-filter-row__on { transform: scaleX(-1); }
</style>
