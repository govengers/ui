<script setup lang="ts">
// A request before the first answer, in the shape it will have.
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <PaneHead :title="t('agents.desk.loading')" />
  <div class="request" aria-hidden="true">
    <Skeleton width="70%" height="1.75rem" shape="rect" /><Skeleton width="50%" /><Skeleton shape="rect" height="0.5rem" />
    <Skeleton v-for="row in 8" :key="row" shape="rect" height="1.25rem" />
  </div>
</template>

<style scoped>
.request { display: grid; gap: var(--ui-space-4); }
.request > :nth-child(3) { margin-block-end: var(--ui-space-5); }
</style>
