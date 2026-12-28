<script setup lang="ts">
// LoadPiece: one thing of LoadGrid, as long as it is big, or its place while it is on its way.
import { computed, inject } from 'vue'
import Icon from '../../Icon/Icon.vue'
import { loadKey } from './context'
import type { LoadItem } from './load'

const props = defineProps<{
  item: LoadItem
  /** `button`: the thing itself. `comes`: where it would stand. `went`: where it came from. */
  as: 'button' | 'comes' | 'went'
  /** Beyond the capacity: the share of it, 0 to 1. */
  over?: number | undefined
  /** A proposal puts it here. */
  comes?: boolean | undefined
  /** Its whole name and its amount, where it does not stand to scale. */
  whole?: boolean | undefined
}>()
const load = inject(loadKey)!
const lift = computed(() => (load.lifted.value?.id === props.item.id ? load.lifted.value : undefined))
const text = computed(() => (props.whole ? props.item.label : props.item.text ?? props.item.label))
const icon = computed(() => (props.item.problem !== undefined ? 'triangle-exclamation-point' : props.item.fixed ? 'lock' : props.item.icon))
const back = computed(() => load.marked()?.has(props.item.id) === false)
</script>

<template>
  <button
    v-if="as === 'button'" type="button" class="ui-load__piece" v-bind="load.bind(item.id)" :data-load-item="item.id" :aria-label="load.sentence(item)" :tabindex="load.stop.value === item.id ? 0 : -1"
    :aria-pressed="load.selected() === item.id || undefined" :aria-expanded="load.open.value === item.id" aria-haspopup="dialog"
    :data-state="item.state ?? 'planned'" :data-problem="item.problem !== undefined || undefined" :data-movable="load.movable(item) || undefined" :data-over="(over ?? 0) > 0 || undefined" :data-back="back || undefined"
    :data-comes="(comes && !lift) || undefined" :data-lifted="lift?.by" :data-refused="lift?.refused || undefined" :data-whole="whole || undefined" :style="{ '--over': over ?? 0 }"
    @click="load.press(item, $event.currentTarget as HTMLElement)" @contextmenu.prevent="load.press(item, $event.currentTarget as HTMLElement)"
  >
    <span class="ui-load__text"><Icon v-if="icon" :name="icon" size="sm" /><span>{{ text }}</span></span>
    <span v-if="whole" class="ui-load__amount">{{ load.say(item.amount, true) }}</span>
  </button>
  <span v-else class="ui-load__piece" aria-hidden="true" :data-way="as" :data-refused="lift?.refused || undefined" :data-over="(over ?? 0) > 0 || undefined" :data-whole="whole || undefined" :style="{ '--over': over ?? 0 }">
    <span class="ui-load__text"><span>{{ text }}</span></span>
    <span v-if="whole" class="ui-load__amount">{{ load.say(item.amount, true) }}</span>
  </span>
</template>

<style scoped src="./LoadPiece.css"></style>
