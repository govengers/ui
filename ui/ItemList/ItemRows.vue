<script lang="ts">
export const rowSlots = ['lead', 'title', 'end', 'text', 'note', 'action'] as const
</script>

<script setup lang="ts" generic="Item extends ListItem">
// ItemRows: the rows of one group of an ItemList. A component of its own because `v-memo` keeps what it drew once per
// template: two groups in one template throw out each other's, and every key would draw all rows again.
import { useI18n } from 'vue-i18n'
import ItemRow from './ItemRow.vue'
import type { ListItem } from './items'

defineProps<{
  items: readonly Item[]
  /** Of a list without groups, where no head names it. */
  label: string | undefined
  marked: string | null | undefined
  /** The row that Tab goes to. */
  stop: string | undefined
  selectable: boolean | undefined
  has: (id: string) => boolean
  rowAttrs: ((item: Item) => Record<string, unknown>) | undefined
}>()
const emit = defineEmits<{ press: [item: Item, event: MouseEvent]; tick: [id: string, range: boolean] }>()
const slots = defineSlots<Partial<Record<(typeof rowSlots)[number], (scope: { item: Item }) => unknown>>>()
const { locale } = useI18n()
/** Asked with every drawing: Vue tells nobody when a slot comes or goes. */
const filled = (): (typeof rowSlots)[number][] => rowSlots.filter((name) => slots[name])
</script>

<template>
  <ul :aria-label="label">
    <ItemRow v-for="item in items" :key="item.id" v-memo="[item, marked === item.id, stop === item.id, selectable, has(item.id), filled().join(), rowAttrs ? {} : 0, locale]" v-bind="rowAttrs?.(item)" :item="item" :current="marked === item.id" :stop="stop === item.id" :ticked="selectable ? has(item.id) : undefined"
      @press="emit('press', item, $event)" @tick="emit('tick', item.id, $event)">
      <template v-for="name in filled()" #[name]><slot :name="name" :item="item" /></template>
    </ItemRow>
  </ul>
</template>
