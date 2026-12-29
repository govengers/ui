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
import { inject, provide, ref, watch } from 'vue'
import { useChanged } from '../changed'
import Skeleton from '../Skeleton/Skeleton.vue'
import DescriptionValue from './DescriptionValue.vue'
import { draftsKey, type Drafts } from './saving'

const props = withDefaults(defineProps<{
  items: readonly Description[]
  /** At most so many columns. */
  columns?: 1 | 2 | 3 | undefined
  /** The name above its value, also where there is room: a few key facts side by side. */
  stacked?: boolean | undefined
  /** For a side pane: short names that stay beside their values down to 16.75rem. */
  beside?: boolean | undefined
  /** Values that are still undefined are on their way. */
  loading?: boolean | undefined
  /** Saves what was changed. A rejection is said at the field. */
  save?: Save | undefined
  /** The id of what this is about. What is typed belongs to it: never saved to another one, and there again on the way back. */
  record?: string | number | undefined
  /** Whose values they are, "Café Lindgrün": said when one could not be saved and they are no longer on screen. */
  of?: string | undefined
}>(), { columns: 2 })

const slots = defineSlots<{
  /** In place of the text, when there is a value: a Badge, a Meter. */
  [value: `value-${string}`]: (props: { item: Description }) => unknown
  /** A control of your own for changing it. */
  [edit: `edit-${string}`]: (props: { value: string; update: (value: string) => void; busy: boolean }) => unknown
}>()

provide(draftsKey, inject<Drafts>(draftsKey, () => new Map(), true))

/** So the bars look like values and not like a fence. */
const widths = ['8rem', '6rem', '11rem', '7rem']

// Only a value whose bar somebody saw fades in: what was known all the time stays. The opacity of the bar
// knows, whatever delay the look has.
const list = ref<HTMLElement>()
const arrived = ref<ReadonlySet<string>>(new Set())
watch(() => props.items.filter((item) => props.loading && item.value === undefined).map(({ key }) => key), (now, before) => {
  const bar = list.value?.querySelector('.ui-skeleton')
  if (bar && Number(getComputedStyle(bar).opacity) > 0) arrived.value = new Set(before.filter((key) => !now.includes(key)))
})
/** Names that came by the person's own act, a note where there was none: the value of each is what they changed. */
const names = (): string => props.items.map(({ key }) => key).join('\n')
const { changed: own } = useChanged(names)
const came = ref<ReadonlySet<string>>(new Set())
watch(names, (now, before) => { came.value = new Set(now.split('\n').filter((key) => !before.split('\n').includes(key))) })
</script>

<template>
  <dl ref="list" class="ui-description-list" :data-stacked="stacked || undefined" :data-beside="beside || undefined" :data-actions="items.some((item) => item.copy || (item.edit && save)) || undefined" :data-three="(stacked && columns === 3 && items.length === 3) || undefined" :aria-busy="loading || undefined" :style="{ '--_most': columns }">
    <div v-for="(item, index) in items" :key="item.key" class="ui-description-list__row" :data-wide="item.wide || undefined">
      <dt>{{ item.label }}</dt>
      <dd v-if="loading && item.value === undefined"><Skeleton :width="widths[index % widths.length]" /></dd>
      <dd v-else :data-arrived="arrived.has(item.key) || undefined">
        <DescriptionValue :key="record ?? ''" :item="item" :save="save" :record="record" :of="of" :own="own && came.has(item.key)">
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
  font-size: var(--ui-text-sm);
  /* What a row has above and below its words lies between rows: the first words stand on the line of what is
     beside the list, and as near to its title as any other text. */
  --_y: calc((2rem - 1lh) / 2);
  margin: calc(-1 * var(--_y)) 0;
}
/* Copy and change keep their room beside the value, which has to have some left. */
.ui-description-list[data-actions] { --_least: 27rem; --_beside: 25rem; }
.ui-description-list[data-stacked] { --_least: 10rem; --_gap: var(--ui-space-6); }
/* The name, the gap and the 10rem of a value: what is left in a pane of 20rem in every look. */
.ui-description-list[data-beside] { --_label: 6rem; --_least: 16.75rem; --_beside: 16.75rem; }
.ui-description-list[data-beside] .ui-description-list__row { column-gap: var(--ui-space-3); }
/* Three key facts stand side by side on a phone, too: two and one would be a gap. */
.ui-description-list[data-three] { --_least: 5rem; --_gap: clamp(var(--ui-space-4), 5%, var(--ui-space-6)); }

/* Under --_beside of width --_narrow is huge, else nothing: then the name takes the line and its value the
   next. A container query would let the list collapse in a box that is as wide as its content. */
.ui-description-list__row { display: flex; flex-wrap: wrap; column-gap: var(--ui-space-4); min-width: 0; }
.ui-description-list__row > * { --_narrow: calc((var(--_beside) - 100%) * 999); }
.ui-description-list[data-stacked] .ui-description-list__row > * { --_narrow: 100vw; }
.ui-description-list__row[data-wide] { grid-column: 1 / -1; }

dt { flex: 0 0 clamp(var(--_label), var(--_narrow), 100%); min-width: 0; margin-block: clamp(0px, var(--_narrow), var(--ui-space-1)) clamp(-1.5 * var(--_y), -1 * var(--_narrow), 0px); padding-block: calc(var(--_y) + var(--_more, 0px)); color: var(--ui-muted); overflow-wrap: anywhere; hyphens: auto; }
dd { flex: 1 1 clamp(10rem, var(--_narrow), 100%); min-width: 0; margin: 0; padding-block: var(--_more, 0px); }
dd > .ui-skeleton { padding-block: var(--_y); }
/* A field for a finger is higher than its row: beside its name it reaches over the row on both sides, so its
   text stays on the line of the name; under its name it has only the lower one. */
dd:has(> .ui-description-editor) { --_over: min(0px, (2rem - var(--ui-control-h-sm)) / 2); margin-block-start: clamp(var(--_over), var(--_narrow), 0px); }

/* Beside their names the values stand 2rem apart, and two targets of a finger would lie over each other. */
@media (pointer: coarse) {
  .ui-description-list:is([data-actions], :has(dd a)) .ui-description-list__row > :is(dt, dd) { --_most-more: calc((var(--ui-touch-min) - 2rem) / 2); --_more: clamp(0px, var(--_most-more) - var(--_narrow), var(--_most-more)); }
}

dd[data-arrived] { animation: ui-description-seen var(--ui-duration) var(--ui-ease-out); }
@keyframes ui-description-seen { from { opacity: 0; } }

/* What one can do with a value shows on its row. That it can be changed at all shows always: a dotted line. */
@media (hover: hover) {
  .ui-description-list__row { --ui-description-actions: 0; }
  .ui-description-list__row:is(:hover, :focus-within) { --ui-description-actions: 1; }
}
</style>
