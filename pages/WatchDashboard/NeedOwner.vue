<script setup lang="ts">
// Whose a need is. Only what nobody has is marked: somebody has to take it. What waits for the reader is as strong as the
// name of the row, the names of the others are plain.
import { useI18n } from 'vue-i18n'
// In a project: import type { Need } from '@/api/api'
import type { Need } from '@/fake/api'
import Badge from '../../ui/Badge/Badge.vue'

defineProps<{ owner: Need['owner']; me: string | undefined }>()
const { t } = useI18n()
</script>

<template>
  <Badge v-if="!owner" variant="warning" :plain="false">{{ t('home.watch.nobody') }}</Badge>
  <span v-else class="name" :data-me="owner.id === me || undefined">{{ owner.id === me ? t('home.watch.you') : owner.name }}</span>
</template>

<style scoped>
.name { color: var(--ui-ink-2); }
.name[data-me] { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
</style>
