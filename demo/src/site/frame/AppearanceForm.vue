<script setup lang="ts">
// Everything a person may set about how the site looks: the panel in the bar, the sheet on phones.
import { computed, onScopeDispose, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import { changed, choose, density, look, looks, missed, missedText, motion, resetAt, theme, titleOf, wanted } from '../appearance'
import LookChoice from './LookChoice.vue'
import { useReach } from './reach'

const emit = defineEmits<{ leave: [] }>()
const route = useRoute()
const reach = useReach()
const themes = [{ value: 'auto', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] as const
const densities = [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }] as const
const motions = [{ value: 'system', label: 'System' }, { value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }] as const

/** Under the mouse: read who a look is for before the whole site puts it on. */
const pointed = ref<string>()
/** Its files take longer than a moment: the mark has moved, the page has not. */
const late = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
watch(() => wanted.value !== look.value, (waits) => {
  clearTimeout(timer)
  if (waits) timer = setTimeout(() => { late.value = true }, 400)
  else late.value = false
}, { immediate: true })
onScopeDispose(() => clearTimeout(timer))
const suits = (name: string): string => `${titleOf(name)}: ${looks.find(({ preset }) => preset === name)?.suits ?? ''}`
/** What went wrong first: the mouse is still on the look that did not come. */
const says = computed(() => (missed.value ? missedText.value : late.value ? `${titleOf(wanted.value)} is loading.` : suits(pointed.value ?? wanted.value)))
</script>

<template>
  <form class="appearance" @submit.prevent>
    <div class="look">
      <LookChoice label="Look" @point="pointed = $event" />
      <p role="status" :aria-live="pointed && !missed && !late ? 'off' : 'polite'">{{ says }}</p>
    </div>
    <div class="rest">
      <span aria-hidden="true">Theme</span><SegmentedControl block size="sm" label="Theme" :options="themes" :model-value="theme" @update:model-value="choose({ theme: $event })" />
      <span aria-hidden="true">Density</span><SegmentedControl block size="sm" label="Density" :options="densities" :model-value="density" @update:model-value="choose({ density: $event })" />
      <span aria-hidden="true">Motion</span><SegmentedControl block size="sm" label="Motion" :options="motions" :model-value="motion" @update:model-value="choose({ motion: $event })" />
    </div>
    <div class="foot">
      <Button v-if="reach('/looks')" size="sm" variant="ghost" to="/looks" @click="emit('leave')">Compare the looks</Button>
      <Button size="sm" variant="ghost" :disabled="!changed" @click="resetAt(route.fullPath)">Restore defaults</Button>
    </div>
  </form>
</template>

<style scoped>
.appearance { display: grid; gap: var(--ui-space-4); }
/* Two lines, so that nothing below moves from look to look. */
.look p { min-height: calc(2em * var(--ui-leading)); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
.rest { display: grid; grid-template-columns: 4rem minmax(0, 1fr); align-items: center; gap: var(--ui-space-2) var(--ui-space-4); padding-block-start: var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* The words of a quiet button begin at the edge of what stands above it. */
.foot { display: flex; justify-content: space-between; margin-inline: calc(-1 * var(--ui-space-3)); }
</style>
