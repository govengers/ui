<script setup lang="ts">
// The Desk before its first answer, in the shape it will have.
import { useI18n } from 'vue-i18n'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'

defineProps<{ part: 'list' | 'request' }>()
const { t } = useI18n()
</script>

<template>
  <div v-if="part === 'list'" class="rows" role="status" :aria-label="t('agents.desk.loading')">
    <div v-for="row in 6" :key="row"><Skeleton shape="rect" width="1.25rem" height="1.25rem" /><Skeleton :lines="2" /></div>
  </div>
  <div v-else class="request" aria-hidden="true">
    <Skeleton width="9rem" /><Skeleton width="28rem" height="1.75rem" shape="rect" /><Skeleton width="20rem" /><Skeleton shape="rect" height="0.5rem" />
    <Skeleton v-for="row in 8" :key="row" shape="rect" height="1.25rem" />
  </div>
</template>

<style scoped>
.rows { display: grid; gap: var(--ui-space-5); padding: var(--ui-space-10) var(--ui-space-4) 0; }
.rows > div { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-3); align-items: center; }
.request { display: grid; gap: var(--ui-space-4); padding: var(--ui-space-8) var(--desk-gutter); }
.request > :nth-child(4) { margin-block-end: var(--ui-space-5); }
</style>
