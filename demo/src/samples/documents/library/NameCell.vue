<script setup lang="ts">
// The name in a row of the list. How the document stands is more than its columns: without room for a
// column of its own it stands under the name, so nobody takes what was sent back for paid.
import { inject, ref } from 'vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { absentColumns } from '../../../../../ui/Table/table'
import { typeMarks } from '../marks'
import type { ShownDocument } from '../world'
import Standing from './Standing.vue'

defineProps<{ document: ShownDocument; /** Several kinds in one list: each with its sign. */ sign?: boolean }>()
const absent = inject(absentColumns, ref([]))
</script>

<template>
  <span class="name">
    <Icon v-if="sign" :name="document.type === null ? 'file-text' : typeMarks[document.type].icon" />
    <span class="lines"><span class="words">{{ document.title }}</span><Standing v-if="absent.includes('state')" :document="document" in-row /></span>
  </span>
</template>

<style scoped>
.name { display: flex; gap: var(--ui-space-2); min-inline-size: 0; }
/* Beside the first line of the name. */
.name > .ui-icon { flex: none; block-size: 1lh; color: var(--ui-muted); }
/* It gives way to the other columns and takes a second line for it; in rows of two lines it stands whole. */
.lines { display: grid; min-inline-size: 15ch; }
.words { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; white-space: normal; overflow-wrap: anywhere; }
.lines > :not(.words) { font-size: var(--ui-text-sm); white-space: normal; }
@container (max-width: 34rem) { .lines { min-inline-size: 0; } .words { -webkit-line-clamp: 3; line-clamp: 3; } }
</style>
