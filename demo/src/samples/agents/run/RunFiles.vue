<script setup lang="ts">
// The files a run has changed so far, with the lines that came and went.
import { useI18n } from 'vue-i18n'
import type { FileChange } from '../model'

defineProps<{ files: FileChange[] }>()
const { t } = useI18n()
</script>

<template>
  <div>
    <h2>{{ t('agents.run.files') }}</h2>
    <ul>
      <li v-for="file in files" :key="file.name"><span class="name">{{ file.name }}</span><span class="added" :aria-label="t('agents.desk.review.added', { n: file.added })">+{{ file.added }}</span><span class="removed" :aria-label="t('agents.desk.review.removed', { n: file.removed })">-{{ file.removed }}</span></li>
    </ul>
  </div>
</template>

<style scoped>
h2 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
li { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; gap: var(--ui-space-3); padding-block: var(--ui-space-1); }
.name { overflow-wrap: anywhere; }
.added, .removed { text-align: end; }
.added { color: var(--ui-success-ink); }
.removed { color: var(--ui-danger); }
</style>
