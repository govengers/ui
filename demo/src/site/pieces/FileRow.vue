<script setup lang="ts">
// One file to copy: its path and size, and its code once somebody opens it.
import { ref } from 'vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import CodeView from './CodeView.vue'
import { kilobytes } from './sizes'

const props = defineProps<{ path: string; bytes: number }>()
const html = ref<string>()
const failed = ref(false)

async function open(event: Event): Promise<void> {
  if (!(event.target as HTMLDetailsElement).open || html.value !== undefined) return
  try {
    const { sources } = await import('virtual:sources')
    html.value = (await sources[props.path]!()).html
  } catch { failed.value = true }
}
</script>

<template>
  <details class="file" @toggle="open">
    <summary><Icon name="chevron-right" size="sm" class="sign" /><code>{{ path }}</code><span class="size">{{ kilobytes(bytes) }}</span></summary>
    <CodeView v-if="html" class="code" :html="html" :label="`Copy ${path}`" />
    <p v-else-if="failed" role="alert">The file did not load. It is on GitHub too.</p>
  </details>
</template>

<style scoped>
summary { display: flex; align-items: center; gap: var(--ui-space-2); min-height: 2rem; padding-block: var(--ui-space-1); cursor: pointer; list-style: none; font-size: var(--ui-text-sm); }
summary::-webkit-details-marker { display: none; }
summary code { min-width: 0; color: var(--ui-ink); overflow-wrap: anywhere; }
.sign { color: var(--ui-muted); transition: rotate var(--ui-duration-fast) var(--ui-ease); }
.file[open] .sign { rotate: 90deg; }
:global([dir="rtl"]) .file:not([open]) .sign { scale: -1 1; }
.size { margin-inline-start: auto; color: var(--ui-muted); white-space: nowrap; }
.code { --code-most: 30rem; margin-block: var(--ui-space-1) var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-control); }
p { padding-block-end: var(--ui-space-3); color: var(--ui-danger); font-size: var(--ui-text-sm); }
@media (hover: hover) { summary:hover code { text-decoration: underline; } }
@media (pointer: coarse) { summary { min-height: var(--ui-touch-min); } }
</style>
