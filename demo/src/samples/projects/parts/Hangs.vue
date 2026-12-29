<script setup lang="ts">
// What hangs on an issue, both ways: what it waits for, from whom and until when, and what waits for it. It
// stands over what is to be decided, for that is what the decision holds up or sets free.
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { to } from '../areas'
import { useDirectory } from '../directory'
import type { Issue } from '../model'
import type { IssueRecord } from '../server/reads'
import { useWords } from '../words'

defineProps<{ record: IssueRecord }>()
const { t } = useI18n()
const { firstNameOf } = useDirectory()
const words = useWords()
const facts = ({ assignee, due }: Issue): string => [firstNameOf(assignee), due ? t('projects.today.due', { day: words.day(due) }) : ''].filter(Boolean).join(', ')
</script>

<template>
  <ul v-if="record.waits.length + record.holds.length + record.gates.length > 0" class="hangs">
    <li v-for="other in record.waits" :key="other.id" data-waits>
      <Icon name="ban" size="sm" />
      <p>{{ t('projects.issue.waitsFor') }} <RouterLink :to="to('issue', { params: { id: other.id } })!">{{ other.id }} {{ other.title }}</RouterLink> <span>{{ facts(other) }}</span></p>
    </li>
    <li v-for="other in record.holds" :key="other.id">
      <Icon name="link" size="sm" />
      <p>{{ t('projects.issue.holdsUp') }} <RouterLink :to="to('issue', { params: { id: other.id } })!">{{ other.id }} {{ other.title }}</RouterLink> <span>{{ facts(other) }}</span></p>
    </li>
    <li v-for="gate in record.gates" :key="gate.id">
      <Icon name="diamond" size="sm" />
      <p>{{ t('projects.issue.holdsUp') }} <RouterLink :to="to('timeline', { query: { gate: gate.id } })!">{{ gate.name }}</RouterLink> <span>{{ words.day(gate.date) }}</span></p>
    </li>
  </ul>
</template>

<style scoped>
.hangs { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
.hangs > li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-2); }
.hangs :first-child { margin-block-start: 0.15em; }
.hangs :deep(svg) { color: var(--ui-muted); }
[data-waits] :deep(svg) { color: var(--ui-warning); }
a { color: inherit; }
span { color: var(--ui-ink-2); white-space: nowrap; }
</style>
