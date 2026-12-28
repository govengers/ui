<script setup lang="ts" generic="Item extends ListItem">
// One row of an ItemList. The whole row is one control, a button or a link; the box to tick and the
// main action beside it are their own. Only the row that Tab goes to has its controls in Tab's way.
import { computed, onMounted, onUpdated, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Checkbox from '../Checkbox/Checkbox.vue'
import Icon from '../Icon/Icon.vue'
import type { ListItem } from './items'

const props = defineProps<{
  item: Item
  current: boolean
  /** Tab goes to this one. */
  stop: boolean
  /** Undefined: rows cannot be ticked. */
  ticked: boolean | undefined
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

const tag = computed(() => (props.item.to === undefined ? 'button' : RouterLink))
const led = computed(() => slots.lead !== undefined || props.item.icon !== undefined)
const second = computed(() => slots.text !== undefined || slots.note !== undefined || Boolean(props.item.text || props.item.note))

/** Shift was held when the box was pressed: its change event does not say so. */
let shift = false

// What the page put into `action` keeps its own tabindex for the time when Tab comes here.
const action = useTemplateRef<HTMLElement>('action')
function park(): void {
  for (const control of action.value?.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]') ?? []) {
    const parked = control.dataset['parked']
    if (props.stop && parked !== undefined) {
      delete control.dataset['parked']
      if (parked) control.setAttribute('tabindex', parked)
      else control.removeAttribute('tabindex')
    } else if (!props.stop && parked === undefined && control.tabIndex >= 0) {
      control.dataset['parked'] = control.getAttribute('tabindex') ?? ''
      control.tabIndex = -1
    }
  }
}
onMounted(park)
onUpdated(park)
</script>

<template>
  <li class="ui-item" :data-row="item.id" :data-current="current || undefined" :data-ticked="ticked || undefined" :data-unread="item.unread" :data-swaps="(led && ticked !== undefined) || undefined">
    <Checkbox v-if="ticked !== undefined" class="ui-item__check" size="sm" :model-value="ticked" :label="t('ui.selectRow', { row: item.title })" hide-label
      @click.capture="shift = $event.shiftKey" @update:model-value="emit('tick', shift)" />
    <component :is="tag" class="ui-item__press" v-bind="item.to === undefined ? { type: 'button' } : { to: item.to }" :tabindex="stop ? 0 : -1" :aria-current="current ? 'true' : undefined" @click="emit('press', $event)">
      <span v-if="led" class="ui-item__lead"><slot name="lead" :item="item"><Icon :name="item.icon!" /></slot></span>
      <span class="ui-item__lines">
        <span class="ui-item__line">
          <span class="ui-item__title"><slot name="title" :item="item">{{ item.title }}</slot></span>
          <span v-if="item.end || $slots.end" class="ui-item__end"><slot name="end" :item="item">{{ item.end }}</slot></span>
        </span>
        <span v-if="second" class="ui-item__line" data-second>
          <span class="ui-item__text"><slot name="text" :item="item">{{ item.text }}</slot></span>
          <span v-if="item.note || $slots.note" class="ui-item__note" :data-tone="item.tone"><slot name="note" :item="item">{{ item.note }}</slot></span>
        </span>
      </span>
    </component>
    <span v-if="$slots.action" ref="action" class="ui-item__action"><slot name="action" :item="item" /></span>
  </li>
</template>

<style scoped src="./row.css"></style>
