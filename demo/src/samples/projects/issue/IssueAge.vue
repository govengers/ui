<script setup lang="ts">
// Said only where it is true: it takes longer than most issues did (the longest 15 of 100 left out). For how
// long stands in the sentence about it; this is what that is measured by, counted, and the way to the report that shows it.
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
  const { most, finished, spread } = flow.data.value ?? {}
  if (!props.issue.signs.includes('long') || most == null) return undefined
  return { most: words.days(most), all: finished, n: spread!.reduce((sum, { days, finished }) => sum + (days <= most ? finished.length : 0), 0) }
})
</script>

<template>
  <p v-if="says" class="late">{{ t('projects.issue.age', says) }} <RouterLink v-if="to('flow') && route.name !== 'flow'" :to="to('flow')!">{{ t('projects.nav.flow') }}</RouterLink></p>
</template>

<style scoped>
.late { color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.late > a { color: inherit; }
</style>
