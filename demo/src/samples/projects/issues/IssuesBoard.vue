<script setup lang="ts">
// The board of one cycle. A card says in one line what the stand-up is about: what it waits for, who
// waits for it, that it takes longer than usual. All others are plain.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Board from '../../../../../ui/blocks/Board/Board.vue'
import type { BoardColumn, CardFacts, Placement } from '../../../../../ui/blocks/Board/board'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import type { MenuEntry } from '../../../../../ui/Menu/menu'
import { useCommands } from '../commands'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { flow, type Issue } from '../model'
import { useStanding } from '../parts/standing'
import { titled } from '../parts/text'
import { useRoom } from '../room'
import { effortOf, lockedBy } from '../rules/issues'
import { useWords } from '../words'
import { calls, live } from '../world'
import IssuesBar from './IssuesBar.vue'
import { useIssueKeys } from './keys'
import { useNewHere } from './newHere'
import { useOnScreen } from './onScreen'
import { useIssuesView } from './view'

const { t } = useI18n()
const view = useIssuesView()
const words = useWords()
const { nameOf } = useDirectory()
const { explain, deleteIssue, takeBack } = useCommands()

const sort = ['position'] as const

/** The same read as the board's, for the order of J and K and for the keys on a card. */
const list = useLiveList(live.issues, { filter: view.filter, sort: [...sort], limit: 500 })
const { filter, base } = useOnScreen(() => flow.flatMap((status) => list.items.value.filter((issue) => issue.status === status)).map(({ id }) => id))
watch(filter, (now) => { list.filter.value = now })

/** All cards of the cycle: what a filter leaves out still fills a column. */
const all = useLiveList(live.issues, { filter: view.base, sort: [...sort], limit: 500 })
watch(base, (now) => { all.filter.value = now })
const inColumn = (issues: readonly Issue[], key: string): number => issues.filter(({ status }) => status === key).length
const hiddenIn = (key: string): number => (view.narrowed ? Math.max(0, inColumn(all.items.value, key) - inColumn(list.items.value, key)) : 0)
const columns = computed((): BoardColumn[] => flow.map((key) => ({ key, label: t(marks.status[key].word), hidden: hiddenIn(key), ...(key === 'doing' ? { limit: 8 } : key === 'review' ? { limit: 4 } : key === 'done' ? { cap: 6, create: false as const } : {}) })))

const { of: standingOf, and } = useStanding()
const factsOf = (issue: Issue): CardFacts => ({
  id: issue.id, note: standingOf(issue), person: issue.assigneeName ?? undefined,
  facts: [
    issue.estimate === null ? undefined : words.days(issue.estimate),
    // The usual priority says nothing, and beside its day neither does High.
    issue.priority === 'urgent' || (issue.priority === 'high' && !issue.signs.includes('due')) ? { text: t(marks.priority[issue.priority].word), icon: marks.priority[issue.priority].icon, ...(issue.priority === 'urgent' ? { tone: 'danger' as const } : {}) } : undefined,
    issue.due !== null && issue.signs.includes('due') ? { text: t('projects.board.dueFact', { day: words.day(issue.due) }), tone: 'warning' as const } : undefined,
  ],
})
function sumOf(issues: Issue[], { limit, hidden = 0 }: BoardColumn): string {
  const days = words.effort(effortOf(issues))
  return limit !== undefined && hidden > 0 ? t('projects.board.shown', { n: issues.length, days }) : days
}

/** Nothing is done that still waits for something. */
const barOf = ({ waitsFor }: Issue, column: string): string | undefined => (column === 'done' && waitsFor.length > 0 ? t('projects.board.barred', { others: and(waitsFor) }) : undefined)

const newHere = useNewHere()
const create = (title: string, { column, rank }: Placement): Promise<unknown> => newHere(title, { status: column as Issue['status'], position: rank })

const root = useTemplateRef<HTMLElement>('root')
// Beside an open issue, or on a tablet, there is no room for all four. What is done steps aside then
// and comes back with the room; who opens it by hand keeps it open.
const folded = ref<string[]>([])
watch(useRoom(root, 58), (room) => { folded.value = [...folded.value.filter((key) => key !== 'done'), ...(room ? [] : ['done'])] })
const { ask } = useIssueKeys(root, { find: (id) => list.items.value.find((issue) => issue.id === id) })
const actionsOf = (issue: Issue): MenuEntry[] => [
  { items: (['assignee', 'priority', 'estimate', 'cycle'] as const).filter((field) => lockedBy(field, issue) === undefined).map((field) => ({ label: t(`projects.fields.${{ assignee: 'person', priority: 'priority', estimate: 'days', cycle: 'cycle' }[field]}`), keys: ({ assignee: 'a', priority: 'p', estimate: 'e', cycle: 'y' } as const)[field], detail: { assignee: nameOf(issue.assignee), priority: t(marks.priority[issue.priority].word), estimate: issue.estimate === null ? '' : words.days(issue.estimate), cycle: issue.cycle ?? '' }[field], run: () => ask(field, issue.id) })) },
  { label: t('projects.issue.delete'), icon: 'trash', danger: true, action: 'deleteIssue', run: () => void deleteIssue(issue) },
]
</script>

<template>
  <div ref="root" class="issues-board" tabindex="-1" :data-fills="!view.asPage || undefined">
    <IssuesBar :total="list.total.value" />
    <Board :target="live.issues" :filter="filter" :sort="[...sort]" :limit="500" :columns="columns" column-field="status" rank-field="position" :label="t('projects.board.label')"
      :item-label="(issue) => titled(issue.title)" :card-facts="factsOf" :card-to="({ id }) => view.to(id)" :current="view.open ?? undefined" :sum="sumOf" :card-actions="actionsOf" v-model:folded="folded"
      :move="calls.moveIssue" :move-args="({ id }, { column, rank }) => ({ parameters: { id }, body: { status: column as Issue['status'], position: rank } })" :take-back="takeBack" :bars="barOf" :move-error="explain"
      :create="create" :create-label="t('projects.frame.newIssue')">
      <template #empty="{ column }">{{ t(column.hidden ? 'projects.board.noneMatch' : `projects.board.none.${column.key}`) }}</template>
      <template #none>
        <EmptyState v-if="view.narrowed" :query="view.search" :filters="view.narrowedBy"><template #action><Button @click="view.clear()">{{ t('ui.clearFilters') }}</Button></template></EmptyState>
        <EmptyState v-else kind="first-use" :title="t('projects.board.empty.cycle', { number: view.cycle })" :description="t('projects.board.emptyText.cycle')">
          <template #action><Button variant="primary" @click="view.tab = 'backlog'">{{ t('projects.board.toBacklog') }}</Button></template>
        </EmptyState>
      </template>
    </Board>
  </div>
</template>

<style scoped>
.issues-board { display: flex; flex-direction: column; gap: var(--ui-space-4); min-width: 0; min-height: 0; height: 100%; }
.issues-board:focus { outline: none; }
.issues-board[data-fills] { --ui-board-h: none; }
/* Three columns and the folded one beside an open issue on a laptop, and on a tablet, in every look. */
.issues-board[data-fills] { --ui-board-column: 11rem; }
</style>
