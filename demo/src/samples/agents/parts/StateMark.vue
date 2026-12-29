<script setup lang="ts">
// A state as its sign, with or without its word (marks.ts). The word is there for everybody who cannot see the sign.
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { Mark } from '../marks'

defineProps<{ mark: Mark; word?: boolean }>()
const { t } = useI18n()
</script>

<template>
  <span class="state" :data-tone="mark.tone"><Icon :name="mark.icon" size="sm" :label="word ? undefined : t(mark.word)" /><span v-if="word">{{ t(mark.word) }}</span></span>
</template>

<style scoped>
.state { display: inline-flex; align-items: center; gap: var(--ui-space-1); vertical-align: top; color: var(--ui-muted); }
.state[data-tone="info"] { color: var(--ui-info-ink); }
.state[data-tone="success"] { color: var(--ui-success-ink); }
.state[data-tone="warning"] { color: var(--ui-warning-ink); }
.state[data-tone="danger"] { color: var(--ui-danger); }
.state[data-tone="accent"] { color: var(--ui-accent); }
</style>
