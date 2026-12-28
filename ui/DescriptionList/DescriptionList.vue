<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import type { ListOption } from '../listbox'
import type { Save } from './saving'

export interface DescriptionEdit {
  /** What stands in the field, when that is not what is shown: 5000 for "€5,000.00". */
  value?: string | number | undefined
  type?: 'text' | 'email' | 'tel' | 'url' | undefined
  /** One of these, taken from a list. `value` is that of the option that is shown. */
  options?: readonly ListOption[] | undefined
  /** Several lines. */
  multiline?: boolean | undefined
  required?: boolean | undefined
  limit?: number | undefined
}

export interface Description {
  key: string
  label: string
  /** As a person reads it. Nothing, null and '' are said in words; 0 is a value. */
  value?: string | number | null | undefined
  /** What is said when there is no value: "No tax number". */
  empty?: string | undefined
  to?: RouteLocationRaw | undefined
  href?: string | undefined
  /** A button that copies the value, or this text: an IBAN without its spaces. */
  copy?: boolean | string | undefined
  /** It can be changed here; needs `save`. */
  edit?: boolean | DescriptionEdit | undefined
  /** Over the whole width: a note, an address. */
  wide?: boolean | undefined
}
</script>

<script setup lang="ts">
// DescriptionList: names and their values, in as many columns as its own width has room for, the name
// beside its value or above it where that is narrow. What has no value says so in words. A value can be
// copied, and changed in its place.
import { ref, watch } from 'vue'
import Skeleton from '../Skeleton/Skeleton.vue'
import DescriptionValue from './DescriptionValue.vue'

const props = withDefaults(defineProps<{
  items: readonly Description[]
  /** At most so many columns. */
  columns?: 1 | 2 | 3 | undefined
  /** The name above its value, also where there is room: a few key facts side by side. */
  stacked?: boolean | undefined
  /** For a side pane: short names that stay beside their values down to 17rem. */
  beside?: boolean | undefined
  /** Values that are still undefined are on their way. */
  loading?: boolean | undefined
  /** Saves what was changed. A rejection is said at the field. */
  save?: Save | undefined
}>(), { columns: 2 })

const slots = defineSlots<{
  /** In place of the text, when there is a value: a Badge, a Meter. */
  [value: `value-${string}`]: (props: { item: Description }) => unknown
  /** A control of your own for changing it. */
  [edit: `edit-${string}`]: (props: { value: string; update: (value: string) => void }) => unknown
}>()

/** So the bars look like values and not like a fence. */
const widths = ['8rem', '6rem', '11rem', '7rem']

// The values fade in only over bars somebody saw; their opacity knows, whatever delay the look has.
const list = ref<HTMLElement>()
const seen = ref(false)
watch(() => props.loading, (loading) => {
  const bar = list.value?.querySelector('.ui-skeleton')
  seen.value = !loading && bar != null && Number(getComputedStyle(bar).opacity) > 0
})
</script>

<template>
  <dl ref="list" class="ui-description-list" :data-stacked="stacked || undefined" :data-beside="beside || undefined" :data-actions="items.some((item) => item.copy || (item.edit && save)) || undefined" :data-seen="seen || undefined" :aria-busy="loading || undefined" :style="{ '--_most': columns }">
    <div v-for="(item, index) in items" :key="item.key" class="ui-description-list__row" :data-wide="item.wide || undefined">
      <dt>{{ item.label }}</dt>
      <dd v-if="loading && item.value === undefined"><Skeleton :width="widths[index % widths.length]" /></dd>
      <dd v-else>
        <DescriptionValue :item="item" :save="save">
          <template v-if="slots[`value-${item.key}`]" #value><slot :name="`value-${item.key}`" :item="item" /></template>
          <template v-if="slots[`edit-${item.key}`]" #edit="scope"><slot :name="`edit-${item.key}`" v-bind="scope" /></template>
        </DescriptionValue>
      </dd>
    </div>
  </dl>
</template>

<style scoped>
/* As many columns as fit, at most --_most: a column is never narrower than --_least, nor than its share. */
.ui-description-list {
  --_label: 9rem;
  --_least: 23rem;
  --_beside: 22.9rem;
  --_gap: var(--ui-space-8);
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(var(--_least), (100% - (var(--_most) - 1) * var(--_gap)) / var(--_most) - 0.01rem)), 1fr));
  align-items: start;
  column-gap: var(--_gap);
  margin: 0;
  font-size: var(--ui-text-sm);
}
/* Copy and change keep their room beside the value, which has to have some left. */
.ui-description-list[data-actions] { --_least: 27rem; --_beside: 25rem; }
.ui-description-list[data-stacked] { --_least: 10rem; --_gap: var(--ui-space-6); }
.ui-description-list[data-beside] { --_label: 6rem; --_least: 17rem; --_beside: 17rem; }
.ui-description-list[data-beside] .ui-description-list__row { column-gap: var(--ui-space-3); }

/* Under --_beside of width --_narrow is huge, else nothing: then the name takes the line and its value the
   next. A container query would let the list collapse in a box that is as wide as its content. */
.ui-description-list__row { --_y: calc((2rem - 1lh) / 2); display: flex; flex-wrap: wrap; column-gap: var(--ui-space-4); min-width: 0; }
.ui-description-list__row > * { --_narrow: calc((var(--_beside) - 100%) * 999); }
.ui-description-list[data-stacked] .ui-description-list__row > * { --_narrow: 100vw; }
.ui-description-list__row[data-wide] { grid-column: 1 / -1; }

dt { flex: 0 0 clamp(var(--_label), var(--_narrow), 100%); min-width: 0; margin-block: clamp(0px, var(--_narrow), var(--ui-space-1)) clamp(-1.5 * var(--_y), -1 * var(--_narrow), 0px); padding-block: var(--_y); color: var(--ui-muted); overflow-wrap: anywhere; hyphens: auto; }
dd { flex: 1 1 clamp(10rem, var(--_narrow), 100%); min-width: 0; margin: 0; }
dd > .ui-skeleton { padding-block: var(--_y); }
/* A field for a finger is higher than its row: beside its name it reaches over the row on both sides, so its
   text stays on the line of the name; under its name it has only the lower one. */
dd:has(> .ui-description-editor) { --_over: min(0px, (2rem - var(--ui-control-h-sm)) / 2); margin-block-start: clamp(var(--_over), var(--_narrow), 0px); }

.ui-description-list[data-seen] dd { animation: ui-description-seen var(--ui-duration) var(--ui-ease-out); }
@keyframes ui-description-seen { from { opacity: 0; } }

/* What one can do with a value shows on its row. That it can be changed at all shows always: a dotted line. */
@media (hover: hover) {
  .ui-description-list__row { --ui-description-actions: 0; }
  .ui-description-list__row:is(:hover, :focus-within) { --ui-description-actions: 1; }
}
</style>
