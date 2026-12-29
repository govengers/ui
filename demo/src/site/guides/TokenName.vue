<script setup lang="ts">
// The name of a token. A press copies it as it is written in CSS: var(--ui-ink).
import { onBeforeUnmount, ref } from 'vue'
import Icon from '../../../../ui/Icon/Icon.vue'

const props = defineProps<{ name: string }>()
const state = ref<'copied' | 'refused'>()
let timer: ReturnType<typeof setTimeout> | undefined
async function copy(): Promise<void> {
  clearTimeout(timer)
  try {
    await navigator.clipboard.writeText(`var(${props.name})`)
    state.value = 'copied'
  } catch {
    state.value = 'refused'
  }
  timer = setTimeout(() => { state.value = undefined }, 1600)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <button type="button" class="token" :aria-label="`Copy var(${name})`" @click="copy">
    <code>{{ name }}</code>
    <span class="mark" aria-hidden="true"><Icon v-if="state === 'copied'" name="check" size="sm" /><Icon v-else-if="state === 'refused'" name="circle-exclamation-point" size="sm" /><Icon v-else class="hint" name="copy" size="sm" /></span>
    <span class="ui-visually-hidden" role="status">{{ state === 'copied' ? 'Copied' : state === 'refused' ? 'The browser refused to copy' : '' }}</span>
  </button>
</template>

<style scoped>
.token { position: relative; display: inline-flex; align-items: center; gap: var(--ui-space-1); min-height: 1.5rem; max-width: 100%; padding: 0; border: 0; background: none; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-align: start; }
code { overflow-wrap: anywhere; }
.mark { flex: none; display: grid; width: var(--ui-icon-sm); height: var(--ui-icon-sm); color: var(--ui-accent); }
.hint { opacity: 0; }
.token:focus-visible .hint { opacity: 1; }
@media (hover: none) { .hint { opacity: 1; } }
@media (hover: hover) { .token:hover { color: var(--ui-link); } .token:hover .hint { opacity: 1; } }
@media (pointer: coarse) { .token { min-height: var(--ui-touch-min); } }
</style>
