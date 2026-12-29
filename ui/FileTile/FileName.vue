<script setup lang="ts">
// FileName: the name of a file in one line, cut in its middle when it is too long, so that the number, the
// version and the ending stay. With `:lines="2"` its end goes under its start first. All of it stands there where
// a pointer cannot ask for the rest: under a finger, and while its button or link has the focus of the keyboard. It
// reads in its own direction: in a page from right to left its two parts changed places.
import { computed } from 'vue'
import { splitName } from './file'

const props = defineProps<{ name: string; /** How many lines it may take before it is cut. */ lines?: 1 | 2 | undefined }>()
const parts = computed(() => splitName(props.name))
</script>

<template>
  <span class="ui-file-name" dir="auto" :data-lines="lines" :title="parts[1] ? name : undefined">
    <template v-if="parts[1]"><span class="ui-visually-hidden">{{ name }}</span><span class="ui-file-name__start" aria-hidden="true">{{ parts[0] }}</span><span class="ui-file-name__end" aria-hidden="true">{{ parts[1] }}</span></template>
    <span v-else class="ui-file-name__start">{{ name }}</span>
  </span>
</template>

<style scoped>
.ui-file-name { display: flex; min-inline-size: 0; max-inline-size: 100%; white-space: pre; }
.ui-file-name[data-lines="2"] { flex-wrap: wrap; }
.ui-file-name > :not(.ui-visually-hidden) { min-inline-size: 0; max-inline-size: 100%; overflow: clip; overflow-clip-margin: 0.2em; text-overflow: ellipsis; }
/* The start gives way, all of it; the end loses a letter only where it is longer than the line. */
.ui-file-name__start { flex: 0 1 auto; }
.ui-file-name__end { flex: none; }
:focus-visible > .ui-file-name[data-lines="2"] { display: block; white-space: normal; overflow-wrap: anywhere; }
:focus-visible > .ui-file-name[data-lines="2"] > :not(.ui-visually-hidden) { overflow: visible; }
@media (pointer: coarse) {
  .ui-file-name[data-lines="2"] { display: block; white-space: normal; overflow-wrap: anywhere; }
  .ui-file-name[data-lines="2"] > :not(.ui-visually-hidden) { overflow: visible; }
}
</style>
