<script setup lang="ts">
// The head of a test: which cases, and what is held against what. The agent in it is the way to its draft. Its name is
// what one knows already, so it is said small: the answer under it is the headline of this page.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import { linkTo } from '../routes'
import type { OpenTest } from './useTest'

const props = defineProps<{ shown: OpenTest; actions: PageAction[] }>()
const { t } = useI18n()
const { set, test, published, agent: { agent } } = props.shown
const about = computed(() => {
  const { value } = test
  const key = value === undefined || value.version === value.against.version ? 'live' : published.value ? 'published' : 'draft'
  return { path: `agents.test.about.${key}`, n: value?.version ?? agent.value?.live, live: value?.against.version }
})
const small = { '--ui-text-2xl': 'var(--ui-text-lg)', '--ui-title-narrow': 'var(--ui-text-lg)', '--ui-subtitle-text': 'var(--ui-text-md)' }
</script>

<template>
  <PageHeader :style="small" :title="set!.name" :trail="[{ label: t('agents.nav.tests'), to: linkTo('tests')! }]" :actions="actions">
    <template v-if="agent" #subtitle>
      <i18n-t :keypath="about.path" scope="global"><template #agent><RouterLink class="agent" :to="linkTo('agents.detail', { id: agent.id })!">{{ agent.name }}</RouterLink></template><template #n>{{ about.n }}</template><template #live>{{ about.live }}</template></i18n-t>
    </template>
  </PageHeader>
</template>

<style scoped>
.agent { color: inherit; text-decoration-color: var(--ui-border-strong); }
@media (hover: hover) { .agent:hover { color: var(--ui-ink); text-decoration-color: currentColor; } }
</style>
