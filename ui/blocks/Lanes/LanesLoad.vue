<script setup lang="ts">
// LanesLoad: opens at the sum of a day and takes what the page has to say about it.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { follow } from '../../place'

const props = defineProps<{ anchor: HTMLElement; label: string }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement | null>(null)
let leave = (): void => {}
const close = (): void => panel.value?.hidePopover?.()
onMounted(() => {
  if (!panel.value) return
  panel.value.showPopover?.()
  leave = follow(() => props.anchor, panel.value, () => ({ align: 'start' }), close)
  panel.value.querySelector<HTMLElement>('button, a[href], input')?.focus({ preventScroll: true })
})
onBeforeUnmount(() => leave())
function onToggle(event: Event): void {
  if ((event as ToggleEvent).newState !== 'closed') return
  leave()
  emit('close')
}
</script>

<template>
  <div ref="panel" popover="auto" class="ui-lanes-load ui-panel" role="dialog" :aria-label="label" @toggle="onToggle"><slot :close="close" /></div>
</template>

<style scoped>
.ui-lanes-load { position: fixed; inset: auto; max-inline-size: min(22rem, calc(100vw - var(--ui-space-4))); margin: 0; padding: var(--ui-space-4); background: var(--ui-raised); border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); box-shadow: var(--ui-shadow-md); color: var(--ui-ink); font-size: var(--ui-text-sm); }
</style>
