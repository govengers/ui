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
  /** The share of the strip that is free behind it: where it is too short for its number, that stands there. */
  room?: number | undefined
  /** Its number stands with those of others behind the strip. */
  bare?: boolean | undefined
  /** The share of the strip from its end to the line of the capacity. */
  free?: number | undefined
  /** Its whole name and its amount, where it does not stand to scale. */
  whole?: boolean | undefined
}>()
const load = inject(loadKey)!
const lift = computed(() => (load.lifted.value?.id === props.item.id ? load.lifted.value : undefined))
const icon = computed(() => (props.item.problem !== undefined ? props.item.icon ?? 'triangle-exclamation-point' : props.item.fixed ? 'lock' : props.item.icon))
/** How much room its number needs: a query of the stylesheet cannot count letters. */
const text = computed(() => props.item.text ?? props.item.label)
/** On the shortest its number alone, where it has one. */
const least = computed(() => props.item.number ?? text.value)
const long = computed(() => (least.value.length <= 3 ? 's' : least.value.length <= 6 ? 'm' : undefined))
const behind = computed(() => {
  // Close before the line it stands past it, and needs that much more.
  const free = props.free ?? 0
  const room = (props.room ?? 0) - (free > 0 && free < 0.2 ? free : 0)
  return !props.whole && long.value !== undefined && room > (long.value === 's' ? 0.12 : 0.25)
})
/** The line runs through it: its number has one part of it only. */
const crossed = computed(() => (props.over ?? 0) > 0 && props.over! < 0.999)
const back = computed(() => load.marked()?.has(props.item.id) === false)
/** The text stands on one side of the line, never under it: before it, or behind it when most of the thing is there. */
const beyond = computed(() => ((props.over ?? 0) > 0.5 ? 'text' : (props.over ?? 0) > 0 ? '' : undefined))
</script>

<template>
  <button
    v-if="as === 'button'" type="button" class="ui-load__piece" v-bind="load.bind(item)" :data-load-item="item.id" :aria-label="load.sentence(item)" :tabindex="load.stop.value === item.id ? 0 : -1"
    :aria-pressed="load.selected() === item.id || undefined" :aria-expanded="load.open.value === item.id" aria-haspopup="dialog" :aria-keyshortcuts="whole ? 'P' : load.movable(item) ? 'P L' : 'L'"
    :data-state="item.state ?? 'planned'" :data-problem="item.problem !== undefined || undefined" :data-movable="load.movable(item) || undefined" :data-over="beyond" :data-back="back || undefined"
    :data-comes="(comes && !lift) || undefined" :data-lifted="lift?.by" :data-refused="lift?.refused || undefined" :data-whole="whole || undefined" :data-bare="bare || undefined" :data-behind="behind ? (crossed ? 'm' : long) : undefined" :style="{ '--over': over ?? 0, '--free': free ?? 0, '--letters': least.length }"
    @click="load.press(item, $event)" @contextmenu.prevent="load.press(item)"
  >
    <span class="ui-load__text"><span class="ui-load__words"><Icon v-if="icon" :name="icon" size="sm" /><span v-if="!whole && item.number" class="ui-load__number">{{ item.number }}</span><span v-if="!whole" class="ui-load__short">{{ text }}</span><span class="ui-load__long">{{ item.label }}</span></span></span>
    <span v-if="whole" class="ui-load__amount">{{ load.sayOf(item) }}</span>
    <span v-else-if="behind" class="ui-load__behind">{{ least }}</span>
  </button>
  <span v-else class="ui-load__piece" aria-hidden="true" :data-way="as" :data-refused="lift?.refused || undefined" :data-over="beyond" :data-whole="whole || undefined" :style="{ '--over': over ?? 0 }">
    <span class="ui-load__text"><span class="ui-load__words"><span v-if="!whole && item.number" class="ui-load__number">{{ item.number }}</span><span v-if="!whole" class="ui-load__short">{{ text }}</span><span class="ui-load__long">{{ item.label }}</span></span></span>
    <span v-if="whole" class="ui-load__amount">{{ load.sayOf(item) }}</span>
  </span>
</template>

<style scoped src="./LoadPiece.css"></style>
