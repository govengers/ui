<script setup lang="ts">
// What was said about one record, oldest first: who, when, what.
import type { Note } from '../rules/types'
import { useWords } from './words'

defineProps<{ notes: readonly Note[] }>()
const { person, date, time, said } = useWords()
</script>

<template>
  <ol class="talk">
    <li v-for="note in notes" :key="note.id">
      <p class="by">{{ person(note.from) }}, {{ date(note.at) }}, {{ time(note.at) }}</p>
      <p class="said">{{ said(note) }}</p>
    </li>
  </ol>
</template>

<style scoped>
.talk { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--ui-space-3); }
p { margin: 0; }
.by { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.said { overflow-wrap: anywhere; }
</style>
