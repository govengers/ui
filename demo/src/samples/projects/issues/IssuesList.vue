<script setup lang="ts">
// The same issues as a list, in groups with their days: for planning, where many are changed a little.
// Every value is changed in its cell, by its letter, for all that are ticked, or by dragging rows into
// another group. All of it goes through the same commands.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import ColumnsPicker from '../../../../../ui/blocks/ColumnsPicker/ColumnsPicker.vue'
import { useColumns, type ColumnOption } from '../../../../../ui/blocks/ColumnsPicker/columns'
import { sortTerms } from '../../../../../ui/blocks/SearchTable/searchTable'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import type { MenuEntry } from '../../../../../ui/Menu/menu'
import Table, { type TableColumn, type TableGroup, type TableKey } from '../../../../../ui/Table/Table.vue'
import { useDrag } from '../../../../../ui/drag'
import { formatNumber } from '../../../../../ui/format'
import { useCommands, type IssuePatch } from '../commands'
import { useDirectory } from '../directory'
import { marks } from '../marks'
import { priorities, type Issue } from '../model'
import IssuePicker from '../parts/IssuePicker.vue'
import { useRoom } from '../room'
import { effortOf, lockedBy } from '../rules/issues'
import { useWords } from '../words'
import { live } from '../world'
import GroupBy from './GroupBy.vue'
import { useGroups } from './groups'
import IssuesBar from './IssuesBar.vue'
import IssueSigns from './IssueSigns.vue'
import { useIssueKeys } from './keys'
import NewRow from './NewRow.vue'
import { newTitle } from './newHere'
import { useOnScreen } from './onScreen'
import { useIssuesView } from './view'

const { t, locale } = useI18n()
const view = useIssuesView()
const words = useWords()
const { explain, updateIssue, bulkUpdateIssues, deleteIssues } = useCommands()
const { projects } = useDirectory()

/** What a head of the table is called at the server, where that is not the same. */
const sorts: Partial<Record<string, string>> = { priority: 'weight', assignee: 'assigneeName', project: 'projectName' }
const order = computed(() => [...(sortTerms(view.sort)?.map((term) => term.replace(/\w+/, (key) => sorts[key] ?? key)) ?? []), 'position'] as ('position')[])
const list = useLiveList(live.issues, { filter: view.filter, sort: order.value, limit: 500 })
watch(order, (sort) => { list.sort.value = sort })
const issues = computed(() => list.items.value)
const find = (id: string): Issue | undefined => issues.value.find((issue) => issue.id === id)
/** Their days, counted as the headline does: at least so many where some are not estimated, and nothing to say where none is. */
function sumOf(some: readonly Issue[], figure: (days: number) => string): string | undefined {
  const { days, blank } = effortOf(some.filter(({ id }) => id !== ''))
  return days === 0 ? undefined : `${figure(days)}${blank > 0 ? '+' : ''}`
}

const { groupOf, groups, patchOf } = useGroups(issues)
const folded = ref<TableKey[]>([])
// What is done is looked at seldom, so it begins folded.
watch(() => view.by, (by) => { folded.value = by === 'status' ? ['done'] : [] }, { immediate: true })

const root = useTemplateRef<HTMLElement>('root')
/** With less room a person is the first name, then the face alone, so that a title can be read; the status needs its room, too. */
const roomFor = { told: { whole: useRoom(root, 66), first: useRoom(root, 56) }, both: { whole: useRoom(root, 80), first: useRoom(root, 66) } }
const names = computed(() => { const { whole, first } = roomFor[isTold('status') ? 'told' : 'both']; return whole.value ? undefined : first.value ? 'first' : 'face' })
const columns = computed((): (TableColumn & ColumnOption)[] => [
  { key: 'id', label: t('projects.fields.id'), figures: true, width: '5.5rem', phone: 'detail' },
  { key: 'title', label: t('projects.fields.issue'), sortable: true, kind: 'text', required: true, phone: 'title' },
  { key: 'status', label: t('projects.fields.status'), width: '8.5rem', from: 60 },
  { key: 'priority', label: t('projects.fields.priority'), sortable: true, width: '6.5rem', from: 54, hideOnPhone: true },
  { key: 'project', label: t('projects.fields.project'), sortable: true, kind: 'text', width: '8.5rem', from: 84, hideOnPhone: true },
  { key: 'reported', label: t('projects.fields.reported'), sortable: true, kind: 'date', width: '11rem', phone: 'detail' },
  { key: 'assignee', label: t('projects.fields.person'), sortable: true, kind: 'text', width: { whole: '10.5rem', first: '7rem', face: '5rem' }[names.value ?? 'whole'], phone: 'detail' },
  { key: 'estimate', label: t('projects.fields.days'), sortable: 'desc', align: 'end', width: '4.5rem', phone: 'figure' },
  { key: 'due', label: t('projects.fields.due'), sortable: true, kind: 'date', figures: true, width: '6rem', from: view.asPage ? undefined : 54, phone: 'detail' },
  { key: 'cycle', label: t('projects.fields.cycle'), sortable: true, width: '7rem', from: 74, hideOnPhone: true },
  { key: 'labels', label: t('projects.fields.labels'), width: '9rem', optional: true, hideOnPhone: true },
  { key: 'started', label: t('projects.fields.age'), sortable: true, kind: 'date', figures: true, width: '7rem', optional: true, hideOnPhone: true },
])
/** What the groups or the tab say already is no column. A report has nothing yet but its words and when they came. */
function isTold(key: string): boolean {
  if (view.tab === 'triage') return !['id', 'title', 'reported', 'labels'].includes(key)
  return key === view.by || key === 'reported' || (key === 'cycle' && view.tab !== 'open') || (key === 'status' && !view.hasBoard && view.tab !== 'open')
}
const choice = useColumns(() => columns.value.filter(({ key }) => !isTold(key)), { storageKey: 'lathwork.columns' })

// ---- Ticked rows ----
const selected = ref<TableKey[]>([])
const ticked = computed(() => issues.value.filter(({ id }) => selected.value.includes(id)))
// Whoever moves ten issues to the next cycle is done with them here.
watch(issues, (now) => {
  const here = new Set<TableKey>(now.map(({ id }) => id))
  if (selected.value.some((id) => !here.has(id))) selected.value = selected.value.filter((id) => here.has(id))
})
const change = (some: readonly Issue[], patch: IssuePatch): Promise<unknown> => (some.length === 1 ? updateIssue(some[0]!, patch) : bulkUpdateIssues(some.map(({ id }) => id), patch))

// One line of pickers is all a phone has for them; what is set most seldom goes behind the dots.
// A report is accepted by itself, with a plan of its own: until then it has no cycle and no status to set.
const setters = computed(() => (view.tab === 'triage' ? [] : (['cycle', 'status', 'assignee', 'priority'] as const).filter((field) => (field === 'priority' ? !view.asPage : field !== 'cycle' || unfinished.value.length > 0))))
/** What is done stays in the cycle it was done in; the button says how many of the ticked ones it moves. */
const unfinished = computed(() => ticked.value.filter((issue) => lockedBy('cycle', issue) === undefined))
const verbOf = (field: 'cycle' | 'status' | 'assignee' | 'priority'): string => (field === 'cycle' && unfinished.value.length < ticked.value.length ? t('projects.board.moveOpen', { n: unfinished.value.length }, unfinished.value.length) : t(view.asPage && field === 'cycle' ? 'projects.fields.cycle' : `projects.board.set.${field}`))
const deleteThem = computed(() => t('projects.board.deleteMany', { n: ticked.value.length }, ticked.value.length))
const further = computed((): MenuEntry[] => [
  { label: t('projects.fields.project'), icon: 'folder', items: [...projects.value.map(({ id, name }) => ({ label: name, run: () => void change(ticked.value, { project: id }) })), { label: t('projects.fields.noProject'), run: () => void change(ticked.value, { project: null }) }] },
  ...(view.asPage ? [{ label: t('projects.fields.priority'), icon: marks.priority.high.icon, items: priorities.map((priority) => ({ label: t(marks.priority[priority].word), icon: marks.priority[priority].icon, run: () => void change(ticked.value, { priority }) })) }] : []),
  { label: deleteThem.value, icon: 'trash', danger: true, action: 'bulkDeleteIssues', run: () => void removeTicked() },
])

// ---- A new one in its group ----
/** A row without an id holds the field for it. */
const draft = ref<TableKey>()
/** What is written there: it belongs to the list, for a folded group takes its rows away. */
const written = newTitle()
const rows = computed(() => (draft.value === undefined ? issues.value : [{ id: '', title: '' } as Issue, ...issues.value]))
const groupFor = (issue: Issue): TableKey => (issue.id === '' ? draft.value! : groupOf(issue))
function begin(group: TableGroup): void {
  folded.value = folded.value.filter((key) => key !== group.key)
  draft.value = group.key
  // It may stand there already, or in another group: then the press that left it goes on in it.
  void nextTick(() => root.value?.querySelector<HTMLInputElement>('[name="new-title"]')?.focus())
}

// ---- Rows into another group ----
/** What support reports comes into Triage, and nothing goes back there. */
const takes = (group: TableKey): boolean => patchOf(group).status !== 'triage'
const drag = useDrag<TableKey>({
  ghost: 'label',
  from: (id) => { const issue = view.by === 'none' ? undefined : find(id); return issue && issue.status !== 'triage' ? groupOf(issue) : undefined },
  at(x, y) {
    const line = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-group], [data-key]')
    if (!line || !root.value?.contains(line)) return undefined
    const issue = find(line.dataset['key'] ?? '')
    const group = issue ? groupOf(issue) : groups.value?.find(({ key }) => String(key) === line.dataset['group'])?.key
    return group !== undefined && takes(group) ? group : undefined
  },
  step: () => undefined,
  drop: async ({ ids, spot }) => await change(ids.flatMap((id) => find(id) ?? []), patchOf(spot)) !== undefined,
  along: (id) => (selected.value.includes(id) ? selected.value.map(String) : []),
  name: ([id, ...others]) => (others.length === 0 ? id! : t('projects.issues', { n: others.length + 1 }, others.length + 1)),
  where: (spot) => groups.value?.find(({ key }) => key === spot)?.label ?? '',
})
const over = computed(() => (drag.lift.value?.moved ? drag.lift.value.spot : undefined))
const attrsOf = (issue: Issue): Record<string, unknown> => (issue.id === '' ? { class: 'draft' } : { ...drag.item(issue.id), class: over.value !== undefined && over.value === groupOf(issue) ? 'over' : undefined })

useIssueKeys(root, {
  find, ticked: () => selected.value.map(String),
  more: (focused) => [{ keys: 'x', label: t('projects.board.tick'), run: () => { const id = focused(); if (id !== undefined) selected.value = selected.value.includes(id) ? selected.value.filter((other) => other !== id) : [...selected.value, id] } }],
})
const shown = computed(() => (groups.value ?? [undefined]).flatMap((group) => (group === undefined ? issues.value : folded.value.includes(group.key) ? [] : issues.value.filter((issue) => groupOf(issue) === group.key))))
const { filter } = useOnScreen(() => shown.value.map(({ id }) => id))
watch(filter, (now) => { list.filter.value = now })

/** A press opens it beside the list; the arrow keys go from row to row, and take the open one along. */
function go(id: TableKey | null | undefined): void {
  if (id && (view.open !== null || !(window.event instanceof KeyboardEvent))) view.open = String(id)
}
const removing = ref(false)
async function removeTicked(): Promise<void> {
  if (removing.value) return
  const some = ticked.value
  removing.value = true
  const gone = await deleteIssues(some) !== undefined
  removing.value = false
  // What was ticked meanwhile is for the next step.
  if (gone) selected.value = selected.value.filter((key) => !some.some(({ id }) => id === key))
}
const failed = computed(() => (list.error.value ? explain(list.error.value) : undefined))
</script>

<template>
  <div ref="root" class="issues-list" tabindex="-1">
    <Table v-model:sort="view.sort" v-model:selected="selected" v-model:folded="folded" class="table" density="compact" :caption="t('projects.nav.issues')" selectable :row-selectable="({ id }) => id !== ''" :phone-bar="false" :height="view.asPage ? undefined : '100%'"
      :columns="choice.shown.value" :rows="rows" row-key="id" :group-by="view.by === 'none' ? undefined : groupFor" :groups="groups" :loading="list.loading.value" :loading-rows="12" :error="failed" @retry="list.retry"
      :row-to="(issue) => (issue.id === '' ? undefined : view.to(issue.id))" :row-attrs="attrsOf" :group-totals-only="view.asPage || view.tab === 'triage'" :current="view.asPage ? undefined : view.open" @update:current="go">
      <template #toolbar>
        <IssuesBar :total="list.total.value" :order-by="choice.shown.value.map((column) => ({ ...column, sortable: Boolean(column.sortable) }))"><GroupBy v-if="view.groupings.length > 1" /><ColumnsPicker :choice="choice" /></IssuesBar>
      </template>
      <template #selection="{ words: count }">{{ sumOf(ticked, words.days) === undefined ? count : t('projects.board.selected', { words: count, days: sumOf(ticked, words.days) }) }}</template>
      <template #bulk>
        <IssuePicker v-for="field in setters" :key="field" :field="field" :issues="field === 'cycle' ? unfinished : ticked" :verb="verbOf(field)" />
        <Button v-if="view.tab === 'triage'" size="sm" data-action="bulkDeleteIssues" :loading="removing" @click="removeTicked">{{ deleteThem }}</Button>
        <Menu v-else :label="t('projects.board.more')" :items="further" />
      </template>

      <template #group="{ group }"><span class="group" :data-over="over === group.key || undefined">{{ group.label }}</span></template>
      <!-- Under a head Days a figure is enough; a phone has none. -->
      <template #total-estimate="{ rows: some }">{{ sumOf(some, view.asPage ? words.days : (days) => formatNumber(days, locale)) ?? '–' }}</template>
      <template v-if="view.by !== 'none'" #group-actions="{ group }">
        <Button v-if="takes(group.key) && patchOf(group.key).status !== 'done'" size="sm" variant="ghost" :label="t('projects.board.newIn', { group: group.label })" @click="begin(group)"><template #icon><Icon name="plus" /></template></Button>
      </template>

      <template #cell-title="{ row }">
        <NewRow v-if="row.id === ''" :given="view.by === 'none' ? {} : patchOf(draft!)" :first="issues.filter((issue) => groupOf(issue) === draft)[0]" :written="written" :close="() => { draft = undefined }" />
        <template v-else>
          <span class="issue"><span class="title ui-table__text">{{ row.title }}</span><IssueSigns :issue="row" :weighs="view.asPage && !isTold('priority')" /></span>
          <span v-if="view.tab === 'triage' && row.report" class="report">{{ row.report }}</span>
        </template>
      </template>
      <template v-for="field in (['status', 'priority', 'project', 'assignee', 'estimate', 'due', 'cycle', 'labels'] as const)" :key="field" #[`cell-${field}`]="{ row }">
        <IssuePicker v-if="row.id !== '' && !(view.asPage && field !== 'assignee' && row[field] === null)" :field="field" :issues="[row]" named :plain="view.asPage" :alone="view.asPage" :quiet="!view.asPage && field !== 'assignee'" :class="{ due: field === 'due' && row.signs.includes('due') }" :short="field === 'assignee' && !view.asPage ? names : undefined" :align="field === 'estimate' ? 'end' : 'start'" />
      </template>
      <template #cell-reported="{ row }">{{ row.reported ? words.Moment(row.reported) : '' }}</template>
      <template #cell-started="{ row }">{{ row.started ? words.day(row.started) : '' }}</template>

      <template #empty>
        <EmptyState v-if="view.narrowed" :query="view.search" :filters="view.narrowedBy"><template #action><Button @click="view.clear()">{{ t('ui.clearFilters') }}</Button></template></EmptyState>
        <EmptyState v-else kind="first-use" :title="view.cycle === null ? t(`projects.board.empty.${view.tab}`) : t('projects.board.empty.cycle', { number: view.cycle })" :description="t(`projects.board.emptyText.${view.cycle === null ? view.tab : 'cycle'}`)">
          <template v-if="view.cycle !== null" #action><Button variant="primary" @click="view.tab = 'backlog'">{{ t('projects.board.toBacklog') }}</Button></template>
        </EmptyState>
      </template>
    </Table>
    <drag.Words />
  </div>
</template>

<style scoped>
.issues-list { min-width: 0; min-height: 0; height: 100%; }
.issues-list:focus { outline: none; }
.issue { display: flex; align-items: baseline; gap: var(--ui-space-3); }
/* One line that gives way, as the Table's own texts do; by its class the Table says the whole of it when it is cut. */
.title { display: -webkit-box; min-width: 12ch; overflow: hidden; white-space: normal; word-break: break-all; -webkit-box-orient: vertical; -webkit-line-clamp: 1; line-clamp: 1; }
/* It is due today, or was before. */
.issues-list :deep(.due) { color: var(--ui-warning-ink); }
/* What support wrote. A box in the line, so that the line under a hovered title does not go on below it. */
.report { display: -webkit-inline-box; width: 100%; vertical-align: top; overflow: hidden; white-space: normal; color: var(--ui-muted); font-weight: var(--ui-weight-normal); -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
/* The group that would take the rows in the hand. */
.issues-list :deep(:is(tr:has([data-over]), tr.over) > *) { background: var(--ui-selected); }
@container (max-width: 34rem) {
  .issue { flex-wrap: wrap; row-gap: 0; }
  .title { display: block; flex-basis: 100%; min-width: 0; word-break: normal; text-wrap: pretty; }
}
</style>
