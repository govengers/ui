<script setup lang="ts" generic="Item extends ListItem">
// One row of an ItemList. The whole row is one control, a button or a link; the box to tick and the
// main action beside it are their own. Only the row that Tab goes to has its controls in Tab's way.
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import { park } from '../rows'
import type { ListItem } from './items'

const props = defineProps<{
  item: Item
  current: boolean
  /** Tab goes to this one. */
  stop: boolean
  /** Undefined: rows cannot be ticked. */
  ticked: boolean | undefined
  /** To tick it is all one does with it: the row itself is the box, the one that is drawn
   *  only shows it, and no ground does: where most are ticked, one under all of them says nothing. */
  chosen: boolean
}>()
const emit = defineEmits<{ press: [event: MouseEvent]; tick: [range: boolean] }>()
const slots = defineSlots<{
  lead?: (scope: { item: Item }) => unknown
  title?: (scope: { item: Item }) => unknown
  end?: (scope: { item: Item }) => unknown
  text?: (scope: { item: Item }) => unknown
  note?: (scope: { item: Item }) => unknown
  action?: (scope: { item: Item }) => unknown
}>()
const { t } = useI18n()

const link = computed(() => props.item.to !== undefined && !props.chosen)
const led = computed(() => slots.lead !== undefined || props.item.icon !== undefined)
const second = computed(() => slots.text !== undefined || slots.note !== undefined || Boolean(props.item.text || props.item.note))

/** Shift was held when the box was pressed: its change event does not say so. */
let shift = false

// The box and the action. The row itself says with its own tabindex whether Tab goes there.
const row = useTemplateRef<HTMLElement>('row')
const parkAll = (): void => { for (const own of row.value?.querySelectorAll<HTMLElement>(':scope > :not(.ui-item__press)') ?? []) park(own, props.stop) }
onMounted(parkAll)
onUpdated(parkAll)
</script>

<template>
  <li ref="row" class="ui-item" :data-row="item.id" :data-current="current || undefined" :data-ticked="(ticked && !chosen) || undefined" :data-unread="item.unread" :data-swaps="(led && ticked !== undefined && !chosen) || undefined" :data-still="item.still || undefined">
    <component :is="link ? RouterLink : 'button'" class="ui-item__press" v-bind="link ? { to: item.to } : { type: 'button', ...(chosen ? { 'role': 'checkbox', 'aria-checked': ticked } : {}) }" :tabindex="stop ? 0 : -1" :aria-current="current ? 'true' : undefined" :aria-disabled="item.still || undefined" @click="item.still || emit('press', $event)">
      <span v-if="led" class="ui-item__lead"><slot name="lead" :item="item"><Icon :name="item.icon!" /></slot></span>
      <span class="ui-item__lines">
        <span class="ui-item__line">
          <span v-if="item.unread" class="ui-visually-hidden">{{ t('ui.unread') }}, </span>
          <span class="ui-item__title"><slot name="title" :item="item">{{ item.title }}</slot></span>
          <span v-if="item.end || $slots.end" class="ui-item__end"><slot name="end" :item="item">{{ item.end }}</slot></span>
        </span>
        <span v-if="second" class="ui-item__line" data-second>
          <span class="ui-item__text"><slot name="text" :item="item">{{ item.text }}</slot></span>
          <span v-if="item.note || $slots.note" class="ui-item__note" :data-tone="item.tone"><slot name="note" :item="item">{{ item.note }}</slot></span>
        </span>
      </span>
    </component>
    <!-- After the row, so that Tab comes to the row first; it stands before it all the same. -->
    <Checkbox v-if="ticked !== undefined" class="ui-item__check" size="sm" :model-value="ticked" :label="t('ui.selectRow', { row: item.title })" hide-label :inert="chosen || undefined"
      @click.capture="shift = $event.shiftKey" @update:model-value="emit('tick', shift)" />
    <span v-if="$slots.action" class="ui-item__action"><slot name="action" :item="item" /></span>
  </li>
</template>

<style scoped src="./row.css"></style>
