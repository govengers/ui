<script setup lang="ts">
// What became of the issues of a closed cycle: those that moved on, with where they are now, and
// those that were done in it.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Card from '../../../../../ui/Card/Card.vue'
import ItemList, { type ItemGroup } from '../../../../../ui/ItemList/ItemList.vue'
import { marks } from '../marks'
import { useOpening } from '../issue/opening'
import type { Issue } from '../model'
import { daysOf, isOpen } from '../rules/issues'
import type { CyclePage } from '../server/reads'
import { useWords } from '../words'
import { useIssueItems, type IssueItem } from './rows'

const props = defineProps<{ page: CyclePage; of: string; /** What was done stays folded: with little room it would be the whole page. */ brief?: boolean | undefined }>()
const { t } = useI18n()
const words = useWords()
const itemOf = useIssueItems()
const { open, shows } = useOpening()

const now = (issue: Issue): string => (!isOpen(issue) ? t(marks.status[issue.status].word) : issue.cycle === null ? t('projects.cycle.nowBacklog') : t('projects.cycle.nowIn', { number: issue.cycle }))
const groups = computed((): ItemGroup<IssueItem>[] => [
  { id: 'moved', label: t('projects.cycle.moved'), items: props.page.rolled.map((issue) => itemOf(issue, now(issue))) },
  { id: 'done', label: t('projects.marks.done'), folds: true, items: props.page.finished.map((issue) => itemOf(issue, words.day(issue.finished!))) },
])
const list = useTemplateRef<{ focus: (id: string) => void }>('list')
shows({ ids: () => groups.value.flatMap(({ items }) => items.map(({ id }) => id)), focus: (id) => list.value?.focus(id) })
const folded = ref<string[]>(props.brief ? ['done'] : [])
const daysIn = (group: string): string => words.days(daysOf(group === 'moved' ? props.page.rolled : props.page.finished))
</script>

<template>
  <Card class="outcome" flush :title="t('projects.cycle.outcome')">
    <ItemList ref="list" v-model:folded="folded" :model-value="open" :label="t('projects.cycle.outcome')" :groups="groups" :of="of" :follow="false">
      <template #groupEnd="{ group }"><span class="sum">{{ daysIn(group.id) }}</span></template>
    </ItemList>
  </Card>
</template>

<style scoped>
.outcome { --ui-list-p: calc(var(--ui-card-p) * var(--ui-card-box)); --ui-list-ground: color-mix(in srgb, var(--ui-card-ground) calc(var(--ui-card-box) * 100%), var(--ui-bg)); }
.sum { color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
