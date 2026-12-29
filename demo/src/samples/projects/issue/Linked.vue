<script setup lang="ts">
// What hangs together with an issue, in a short list: another issue with its state, who has it and until
// when, or a gate with its project and its day. The slot stands at its end.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { to } from '../areas'
import { useDirectory } from '../directory'
import Mark from '../Mark.vue'
import type { Gate, Issue } from '../model'
import { useWords } from '../words'

const props = defineProps<{ to: Issue | Gate }>()
const { t } = useI18n()
const { firstNameOf, projectOf } = useDirectory()
const words = useWords()
const row = computed(() => {
  const it = props.to
  if ('signers' in it) return { way: to('timeline', { query: { gate: it.id } })!, name: it.name, about: `${projectOf(it.project)}, ${words.day(it.date)}` }
  return { way: to('issue', { params: { id: it.id } })!, id: it.id, name: it.title, status: it.status, about: [firstNameOf(it.assignee), it.due === null ? '' : t('projects.today.due', { day: words.day(it.due) })].filter(Boolean).join(', ') }
})
</script>

<template>
  <li>
    <Mark v-if="row.status" kind="status" :value="row.status" bare />
    <span v-else class="mark"><Icon name="diamond" size="sm" /></span>
    <p><RouterLink :to="row.way"><span v-if="row.id" class="id">{{ row.id }}</span> {{ row.name }}</RouterLink><span>{{ row.about }}</span></p>
    <slot />
  </li>
</template>

<style scoped>
li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-2); }
p { display: grid; align-content: center; min-height: var(--ui-control-h-sm); }
.mark { min-height: var(--ui-control-h-sm); }
span.mark { display: grid; place-items: center; color: var(--ui-muted); }
.id { white-space: nowrap; }
p > span { color: var(--ui-muted); }
a { text-wrap: pretty; }
</style>
