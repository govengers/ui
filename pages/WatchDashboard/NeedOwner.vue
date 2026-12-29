<script setup lang="ts">
// Whose a need is. Only what waits for the reader is marked; the names of the others are plain, and nobody's is as strong
// as the name of the row: somebody has to take it.
import { useI18n } from 'vue-i18n'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'

defineProps<{ owner: Need['owner']; me: string | undefined }>()
const { t } = useI18n()
</script>

<template>
  <Badge v-if="owner && owner.id === me" variant="warning" :plain="false">{{ t('home.watch.you') }}</Badge>
  <span v-else-if="owner" class="name">{{ owner.name }}</span>
  <span v-else class="nobody">{{ t('home.watch.nobody') }}</span>
</template>

<style scoped>
.name { color: var(--ui-ink-2); }
.nobody { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
