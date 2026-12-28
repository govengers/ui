<script setup lang="ts">
// One part of the pane beside a channel: its heading, how many, and what can be done with all of it.
import { useTemplateRef } from 'vue'

defineProps<{ title: string; count?: number | undefined }>()
defineSlots<{ default: () => unknown; action?: () => unknown }>()
const heading = useTemplateRef<HTMLElement>('heading')
defineExpose({
  show(): void {
    heading.value?.scrollIntoView({ block: 'start' })
    heading.value?.focus({ preventScroll: true })
  },
})
</script>

<template>
  <section>
    <header>
      <h3 ref="heading" tabindex="-1">{{ title }} <span v-if="count !== undefined">{{ count }}</span></h3>
      <slot name="action" />
    </header>
    <slot />
  </section>
</template>

<style scoped>
header { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); min-height: var(--ui-control-h-sm); margin-block-end: var(--ui-space-1); }
h3 { margin: 0; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); scroll-margin-block-start: calc(var(--ui-sticky-top) + var(--ui-space-4)); border-radius: var(--ui-radius-sm); }
span { font-weight: var(--ui-weight-normal); color: var(--ui-muted); }
/* The word of the button stands on the edge of the rows below it. */
header :deep(.ui-button) { margin-inline-end: calc(var(--ui-space-2) * -1); }
</style>
