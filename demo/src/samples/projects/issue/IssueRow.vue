<script setup lang="ts">
// Another issue in a short list: its state, the way to it, who has it and until when. The slot
// stands at its end.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { to } from '../areas'
import { useDirectory } from '../directory'
import Mark from '../Mark.vue'
import type { Issue } from '../model'
import { useWords } from '../words'

const props = defineProps<{ issue: Issue }>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()
const about = computed(() => [firstNameOf(props.issue.assignee), props.issue.due === null ? '' : t('projects.today.due', { day: words.day(props.issue.due) })].filter(Boolean).join(', '))
</script>

<template>
  <li>
    <Mark kind="status" :value="issue.status" bare />
    <p><RouterLink :to="to('issue', { params: { id: issue.id } })!"><span class="id">{{ issue.id }}</span> {{ issue.title }}</RouterLink><span>{{ about }}</span></p>
    <slot />
  </li>
</template>

<style scoped>
li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-2); }
p { display: grid; align-content: center; min-height: var(--ui-control-h-sm); }
.mark { min-height: var(--ui-control-h-sm); }
.id { white-space: nowrap; }
p > span { color: var(--ui-muted); }
a { text-wrap: pretty; }
</style>
