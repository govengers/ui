<script setup lang="ts">
// One token, drawn as what it is: a ground, letters on their ground, a line, a length, a curve.
import { computed, ref } from 'vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import { groundFor, kindOf, points } from './values'

const props = defineProps<{ name: string; value: string }>()
const kind = computed(() => kindOf(props.name))
const token = computed(() => `var(${props.name})`)
const line = computed(() => points(props.value).map(([x, y]) => `${(x * 60).toFixed(1)},${(44 - y * 40).toFixed(1)}`).join(' '))
const run = ref(0)
const time = computed(() => (/^--ui-ease/.test(props.name) ? { animationTimingFunction: token.value, animationDuration: '600ms' } : { animationTimingFunction: 'linear', animationDuration: token.value }))
</script>

<template>
  <span class="drawing" :data-kind="kind">
    <span v-if="kind === 'ground'" class="ground" :style="{ background: token }" />
    <span v-else-if="kind === 'ink'" class="ink" :style="{ color: token, background: `var(${groundFor(name)})` }">12 orders</span>
    <span v-else-if="kind === 'line'" class="line" :style="{ borderColor: token }" />
    <span v-else-if="kind === 'radius'" class="radius" :style="{ borderRadius: token }" />
    <span v-else-if="kind === 'shadow'" class="shadow" :style="{ boxShadow: token }" />
    <span v-else-if="kind === 'space'" class="space" :style="{ width: token }" />
    <span v-else-if="kind === 'height'" class="height" :style="{ height: token }" />
    <span v-else-if="kind === 'face'" class="face" :style="{ fontFamily: token }">Roast 012</span>
    <span v-else-if="kind === 'size'" class="size" :style="{ fontSize: token }">12</span>
    <span v-else-if="kind === 'weight'" class="face" :style="{ fontWeight: token }">Roast 012</span>
    <Icon v-else-if="kind === 'icon'" name="package" :style="{ width: token, height: token }" />
    <button v-else-if="kind === 'curve' || kind === 'time'" type="button" class="play" :aria-label="`Play ${name}`" @click="run += 1">
      <svg v-if="kind === 'curve'" viewBox="0 0 60 48" aria-hidden="true"><polyline :points="line" /></svg>
      <span class="track"><i :key="run" :data-run="run > 0 || undefined" :style="time" /></span>
    </button>
  </span>
</template>

<style scoped>
.drawing { display: flex; align-items: center; min-height: 2rem; min-width: 0; }
.ground, .ink, .line, .shadow, .radius { width: 100%; height: 2rem; border-radius: min(var(--ui-radius-control), 0.5rem); }
.ground { border: var(--ui-border-width) solid var(--ui-border); }
.ink { display: flex; align-items: center; padding-inline: var(--ui-space-2); border: var(--ui-border-width) solid var(--ui-divider); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); white-space: nowrap; overflow: hidden; }
.line { border: 2px solid; background: var(--ui-surface); }
.radius { border: 2px solid var(--ui-ink-2); background: var(--ui-surface-2); }
.shadow { width: calc(100% - 1rem); margin-inline: 0.5rem; background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-divider); }
.space { height: 1rem; max-width: 100%; background: var(--ui-ink-2); }
.height { width: 2rem; background: var(--ui-ink-2); }
.face { font-size: var(--ui-text-lg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.size { line-height: 1.1; white-space: nowrap; overflow: hidden; }
.play { display: grid; gap: var(--ui-space-1); width: 100%; padding: 0; border: 0; background: none; }
svg { width: 3.75rem; height: 3rem; overflow: visible; border-block-end: var(--ui-border-width) solid var(--ui-border-strong); border-inline-start: var(--ui-border-width) solid var(--ui-border-strong); }
polyline { fill: none; stroke: var(--ui-ink); stroke-width: 2; vector-effect: non-scaling-stroke; }
.track { position: relative; display: block; height: 0.75rem; border-radius: var(--ui-radius-pill); background: var(--ui-track); }
.track i { position: absolute; inset-block: 0; left: 0; width: 0.75rem; border-radius: var(--ui-radius-pill); background: var(--ui-accent); }
/* The dot shows the time itself, so it runs in a look that travels less, too; a person who asked for less motion sees it jump. */
.track i[data-run] { animation-name: along; animation-fill-mode: both; }
@keyframes along { from { left: 0; } to { left: calc(100% - 0.75rem); } }
@media (prefers-reduced-motion: reduce) { .track i[data-run] { animation-name: none; left: calc(100% - 0.75rem); } }
</style>
