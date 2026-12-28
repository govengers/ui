<script setup lang="ts">
// RouteWhen: since when somebody has it, whether they were reminded, and until when. A part that is not known is left out.
import { useI18n } from 'vue-i18n'
import type { Due } from '../../due'

defineProps<{ parts: readonly string[]; until?: Due | undefined }>()
const { t } = useI18n()
</script>

<template>{{ parts.join(', ') }}<template v-if="until">{{ parts.length > 0 ? ', ' : '' }}<span class="ui-route-due" :data-late="until.state === 'late' || undefined">{{ t('ui.due', { when: until.text }) }}</span></template></template>

<style scoped>
/* "due 2 days ago" is read as one: it goes to the next line as a whole. */
.ui-route-due { white-space: nowrap; }
.ui-route-due[data-late] { color: var(--ui-danger); }
</style>
