<script setup lang="ts">
// Said only where it is true: it takes longer than 85 of 100 issues did. For how long stands in the
// sentence about it; this is what that is measured by, and the way to the report that shows it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import { to } from '../areas'
import type { Issue } from '../model'
import { useWords } from '../words'
import { live } from '../world'

const props = defineProps<{ issue: Issue }>()
const { t } = useI18n()
const route = useRoute()
const words = useWords()
const flow = useLive(live.flow, () => ({}))
const says = computed(() => {
  const usual = flow.data.value?.most
  return props.issue.signs.includes('long') && usual != null ? { most: words.ofDays(usual) } : undefined
})
</script>

<template>
  <p v-if="says" class="late">{{ t('projects.issue.age', says) }} <RouterLink v-if="to('flow') && route.name !== 'flow'" :to="to('flow')!">{{ t('projects.nav.flow') }}</RouterLink></p>
</template>

<style scoped>
.late { color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.late > a { color: inherit; }
</style>
