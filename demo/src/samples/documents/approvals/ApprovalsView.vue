<script setup lang="ts">
// "Where is my contract?" Every approval by the person who has it, whoever has had one longest first:
// one looks for a person to call, not for a row. By date is the same list for whoever asks what comes
// next. An approval opens beside the list, with its page, its way and what can be done about it.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Avatar from '../../../../../ui/Avatar/Avatar.vue'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import type { TableColumn, TableKey } from '../../../../../ui/Table/Table.vue'
import Tabs from '../../../../../ui/Tabs/Tabs.vue'
import ApprovalRoute from '../../../../../ui/blocks/ApprovalRoute/ApprovalRoute.vue'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import RangePicker from '../../../../../ui/blocks/RangePicker/RangePicker.vue'
import { calendarRange, rangeToConditions, toQuery as rangeToQuery } from '../../../../../ui/blocks/RangePicker/range'
import SearchTable from '../../../../../ui/blocks/SearchTable/SearchTable.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { documentAt } from '../document/address'
import { dayOf } from '../model/time'
import { me, personOf } from '../model/people'
import type { Id, Person } from '../model/types'
import DocumentCell from '../parts/DocumentCell.vue'
import HandOverDialog from '../parts/HandOverDialog.vue'
import OtherDocument from '../parts/OtherDocument.vue'
import { routeProps } from '../parts/route'
import { useWords } from '../words'
import { live, type ShownRoute } from '../world'
import AskDialog from './AskDialog.vue'
import RouteRecord from './RouteRecord.vue'
import { useRouteActs } from './useRouteActs'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const words = useWords()
const acts = useRouteActs()

// ---- which ones ----
const kinds = ['open', 'asked', 'finished'] as const
const kind = computed(() => kinds.find((each) => each === route.query['tab']) ?? 'open')
const byDate = computed(() => kind.value !== 'finished' && route.query['order'] === 'date')
const head = useLive(live.approvals)
const tabs = computed(() => kinds.map((value) => ({ value, label: t(`documents.approvals.tabs.${value}`), to: { query: { ...(value === 'open' ? {} : { tab: value }), ...(byDate.value ? { order: 'date' } : {}) } }, ...(head.data.value === undefined || (value === 'finished' && kind.value === value && !thisYear.value) ? {} : { count: head.data.value[value] }) })))
/** Late among all that waits, or among what I asked for. */
const late = computed(() => (head.data.value?.late ?? []).filter(({ askedBy }) => kind.value !== 'asked' || askedBy === me))
/** Over what is finished it says what waits, too: the tabs stand under this sentence, and would move away from under the pointer without it. */
const subtitle = computed(() => {
  if (head.data.value === undefined) return undefined
  const longest = head.data.value.longest[kind.value === 'asked' ? 'asked' : 'open']
  if (late.value.length > 0) return t('documents.approvals.late', { title: late.value[0]!.title, people: words.value.people(late.value[0]!.waiting), n: late.value.length }, late.value.length)
  return longest ? t('documents.approvals.onTime', { time: words.value.lasting(longest.since) }) : undefined
})
/** As long as the sentence that comes: the button and the tabs stand under it. */
const expected = computed(() => t('documents.approvals.late', { title: 'Storage agreement 2027', people: 'Henrik Aldag', n: 1 }, 1))
const range = ref(calendarRange('thisYear'))
const thisYear = computed(() => rangeToQuery(range.value) === rangeToQuery(calendarRange('thisYear')))
const filter = computed(() => ({ where: { and: kind.value === 'finished'
  ? [{ field: 'state', op: 'in', value: ['done', 'withdrawn'] }, ...rangeToConditions('finishedAt', range.value)]
  : [{ field: 'state', op: 'in', value: ['open', 'sentBack'] }, ...(kind.value === 'asked' ? [{ field: 'askedBy', op: 'eq', value: me }] : [])] } }) as never)
const order = computed({
  get: () => (byDate.value ? 'date' : 'people'),
  set: (value) => void router.replace({ query: { ...route.query, sort: undefined, page: undefined, order: value === 'date' ? 'date' : undefined } }),
})

const columns = computed<TableColumn[]>(() => {
  const label = (key: string): string => t(`documents.approvals.column.${key}`)
  // The route gives way before a name breaks into three lines: with a record open it stands there in words.
  const [document, way] = [{ key: 'title', label: label('document') }, { key: 'steps', label: label('route'), width: '12rem', from: byDate.value ? 60 : 50, hideOnPhone: true }]
  if (kind.value === 'finished') return [document, way, { key: 'askedByName', label: label('asked'), width: '10rem', from: 50 }, { key: 'finishedAt', label: label('finished'), figures: true, width: '11rem', sortable: 'desc', kind: 'date', phone: 'figure' }]
  return [
    document, ...(byDate.value ? [{ key: 'waiting', label: label('waiting'), width: '11rem' }] : []), way,
    { key: 'since', label: label('since'), width: '5.75rem', from: byDate.value ? 42 : 0, sortable: byDate.value, kind: 'date', hideOnPhone: true },
    { key: 'due', label: label('due'), width: '7rem', sortable: byDate.value, kind: 'date', phone: 'figure' },
  ]
})
const defaultSort = computed(() => (kind.value === 'finished' ? { key: 'finishedAt', direction: 'desc' as const } : { key: byDate.value ? 'due' : kind.value === 'asked' ? 'ownPile' : 'pile', direction: 'asc' as const }))

// ---- the open one ----
const list = useTemplateRef('list')
const open = ref<TableKey | null>(null)
const current = computed((): ShownRoute | undefined => list.value?.walk.row as ShownRoute | undefined)
watch(kind, () => { open.value = null })
const reading = ref(false)
const read = ref<ShownRoute>()
function show(row: ShownRoute): void {
  read.value = row
  reading.value = true
}

// ---- what can be done ----
const asking = ref(false)
function asked(id: Id): void {
  void router.replace({ query: { ...route.query, tab: undefined, item: id } })
}
const handing = ref(false)
const step = ref<{ route: ShownRoute; from: Person }>()
function handOver(row: ShownRoute, from: Person = row.waiting[0]!): void {
  step.value = { route: row, from }
  handing.value = true
}
const correct = ({ document }: ShownRoute) => documentAt(document, { tab: 'approval' })
const desk = ({ document }: ShownRoute): { name: string; query: Record<string, string> } => ({ name: 'desk', query: { doc: document } })
/** Everybody whose answer is missing, whoever is signed in first: "You and Henrik Aldag". */
const holdersOf = ({ waiting }: ShownRoute): string => new Intl.ListFormat(locale.value).format([...waiting].sort((one, other) => Number(other.id === me) - Number(one.id === me)).map((person) => words.value.person(person)))
/** The one that has been late longest and has not heard of it today. */
const firstLate = computed(() => late.value.find(canRemind)?.id)
/** With me: to be decided, or, sent back, to be put right by whoever asked. Nobody reminds themselves. */
const isMine = (row: ShownRoute): boolean => row.waiting.some(({ id }) => id === me)
const canRemind = (row: ShownRoute): boolean => !isMine(row) && row.waiting.length > 0 && !row.remindedToday
const remindedAt = ({ remindedAt: at }: ShownRoute): string => t('documents.approvals.reminded', { time: words.value.since(at!) })
/** Reminding is a Button of its own where there is room for one. */
function menuOf(row: ShownRoute, withRemind = true): MenuItem[] {
  if (row.finishedAt !== null) return [{ label: t('documents.approvals.read'), icon: 'file-text', run: () => show(row) }]
  return [
    { label: t('documents.approvals.read'), icon: 'file-text', run: () => show(row) },
    ...(row.mine ? [{ label: t('documents.approvals.decide'), icon: 'inbox' as const, to: desk(row) }] : []),
    ...(isMine(row) && !row.mine ? [{ label: t('documents.approvals.correct'), icon: 'reply' as const, to: correct(row) }] : []),
    ...(!isMine(row) && withRemind ? [{ label: t('documents.approvals.remindPerson', { people: words.value.people(row.waiting) }), icon: 'bell' as const, action: 'remindApprover', disabled: row.remindedToday, ...(row.remindedToday ? { hint: remindedAt(row) } : {}), run: () => void acts.remind(row) }] : []),
    ...(row.state === 'open' ? row.waiting.map((person) => ({ label: row.waiting.length > 1 ? t(person.id === me ? 'documents.approvals.handOverOwn' : 'documents.approvals.handOverFrom', { person: person.name }) : t('documents.approvals.handOver'), icon: 'send' as const, action: 'handOverStep', run: () => handOver(row, person) })) : []),
    { label: t('documents.approvals.withdraw'), icon: 'undo-2', action: 'withdrawApproval', hint: t('documents.approvals.withdrawHint'), run: () => void acts.withdraw(row) },
  ]
}
/** Never the Button one sees first: that is a word to whoever is late, and this one stays as it is when that was said. */
const actions = computed<PageAction[]>(() => [{ label: t('documents.approvals.ask'), icon: 'plus', run: () => { asking.value = true } }])
useShortcuts(() => t('documents.approvals.title'), () => [
  { keys: 'm', label: t('documents.approvals.keys.remind'), run: () => void acts.remind(current.value!), when: open.value !== null && current.value !== undefined && canRemind(current.value) },
  { keys: 'h', label: t('documents.approvals.keys.handOver'), run: () => handOver(current.value!), when: open.value !== null && current.value?.state === 'open' },
  { keys: 'n', label: t('documents.approvals.keys.ask'), run: () => { asking.value = true } },
])
</script>

<template>
  <Page data-page="approvals">
    <PageHeader :title="t('documents.approvals.title')" :subtitle="subtitle" :loading="head.loading.value && 'subtitle'" :expected="expected" :actions="actions">
      <template #tabs><Tabs :items="tabs" :model-value="kind" :label="t('documents.approvals.title')" /></template>
    </PageHeader>

    <DetailDrawer v-model="open" :walk="list?.walk" :item="current" :target="live['routes.item']" :title="(row) => row.title" :to="current && documentAt(current.document, { tab: 'approval' })" :gone="t('documents.approvals.gone')" sync-query>
      <template #list>
        <SearchTable :key="`${kind} ${order}`" ref="list" v-model:open="open" :target="live.routes" :filter="filter" :columns="columns" row-key="id" :default-sort="defaultSort" :group-by="kind === 'finished' || byDate ? undefined : 'holder'"
          :row-actions="menuOf" searchable :search-label="t('documents.approvals.search')" :caption="t('documents.approvals.title')" :noun="(n) => t('documents.approvals.noun', n)" :known-total="kind !== 'finished' || thisYear ? head.data.value?.[kind] : undefined" sync-query>
          <template v-if="kind === 'finished'" #toolbar><RangePicker v-model="range" required sync-query :presets="['thisMonth', 'thisYear', 'lastYear']" /></template>
          <template v-else #tools>
            <SegmentedControl v-model="order" name="order" :label="t('documents.approvals.view.label')" :options="[{ value: 'people', label: t('documents.approvals.view.people') }, { value: 'date', label: t('documents.approvals.view.date') }]" />
          </template>

          <template #group="{ rows }"><span class="person"><Avatar v-for="person in rows[0]!.waiting" :key="person.id" :name="person.name" size="sm" aria-hidden="true" />{{ holdersOf(rows[0]!) }}</span></template>
          <template #group-actions="{ rows }">
            <Button v-if="rows.some(({ mine }) => mine)" size="sm" variant="ghost" :to="{ name: 'desk', query: { pile: 'approve' } }">{{ t('documents.approvals.decideHere') }}</Button>
            <Button v-else-if="isMine(rows[0]!)" size="sm" variant="ghost" :to="correct(rows[0]!)">{{ t('documents.approvals.correct') }}</Button>
            <!-- Whoever has been late longest is called first: that is the Button of the page, the others are words. -->
            <Button v-else size="sm" :variant="rows.some(({ id }) => id === firstLate) ? 'primary' : rows.some(({ overdue }) => overdue) ? 'secondary' : 'ghost'" data-action="remindApprovers" :disabled="!rows.some(canRemind)" :aria-label="rows.some(canRemind) ? t('documents.approvals.remindAllOf', { people: words.people(rows[0]!.waiting), n: rows.filter(canRemind).length }, rows.filter(canRemind).length) : rows.map(remindedAt)[0]" @click="acts.remindAll(rows)">{{ t(`documents.approvals.${!rows.some(canRemind) ? 'remindedAll' : rows.length === 1 ? 'remindAll' : 'remindLeft'}`, { n: rows.filter(canRemind).length }) }}</Button>
          </template>

          <template #cell-title="{ row }"><DocumentCell :page="row.page" :title="row.title" :note="row.amount === null ? row.from : `${row.from}, ${words.money(row.amount)}`" /></template>
          <template #cell-waiting="{ row }">{{ holdersOf(row) }}</template>
          <template #cell-steps="{ row }"><ApprovalRoute v-bind="routeProps(row)" compact /></template>
          <template #cell-since="{ row }">
            <Badge v-if="row.state === 'sentBack'" variant="warning">{{ t('documents.approvals.back') }}</Badge>
            <time v-else :datetime="row.since" :title="words.since(row.since)">{{ words.lasting(row.since) }}</time>
          </template>
          <template #cell-due="{ row }"><span class="due" :data-late="row.overdue || undefined"><Icon v-if="row.overdue" name="triangle-exclamation-point" size="sm" />{{ words.until(row.due) }}</span><span class="lasting">{{ row.state === 'sentBack' ? t('documents.approvals.back') : t('documents.approvals.lasting', { time: words.lasting(row.since) }) }}</span></template>
          <template #cell-askedByName="{ row }">{{ words.person(personOf(row.askedBy)) }}</template>
          <template #cell-finishedAt="{ row }"><Badge v-if="row.state === 'withdrawn'" variant="neutral">{{ t('documents.approvals.state.withdrawn') }}</Badge><template v-else><span class="when">{{ words.when(row.finishedAt!) }}</span><span class="day">{{ words.until(dayOf(row.finishedAt!)) }}</span></template></template>

          <template #empty="{ search, clear }">
            <EmptyState v-if="search" kind="filtered" :query="search"><template #action><Button @click="clear">{{ t('ui.clearSearch') }}</Button></template></EmptyState>
            <EmptyState v-else-if="kind === 'open'" kind="all-clear" :title="t('documents.approvals.empty')" :description="t('documents.approvals.emptyText')" />
            <EmptyState v-else kind="all-clear" :title="t(kind === 'asked' ? 'documents.approvals.emptyAsked' : 'documents.approvals.emptyFinished')" />
          </template>
        </SearchTable>
      </template>

      <template #status="{ item }">
        <Badge v-if="item.state === 'sentBack' || item.state === 'withdrawn'" :variant="item.state === 'sentBack' ? 'warning' : 'neutral'">{{ t(`documents.approvals.state.${item.state}`) }}</Badge>
      </template>
      <template #default="{ item }"><RouteRecord :route="item" @read="show(item)" /></template>
      <template #actions="{ item }">
        <template v-if="item.finishedAt === null">
          <Menu :items="menuOf(item, false).filter(({ to }) => to === undefined)" align="start" />
          <Button v-if="item.mine" variant="primary" :to="desk(item)">{{ t('documents.approvals.decide') }}</Button>
          <Button v-else-if="isMine(item)" variant="primary" :to="correct(item)">{{ t('documents.approvals.correct') }}</Button>
          <Button v-else data-action="remindApprover" :disabled="!canRemind(item)" @click="acts.remind(item)"><template #icon><Icon name="bell" /></template>{{ item.remindedToday ? remindedAt(item) : t('documents.approvals.remindPerson', { people: words.people(item.waiting) }) }}</Button>
        </template>
      </template>
    </DetailDrawer>

    <AskDialog v-model="asking" @asked="asked" />
    <HandOverDialog v-model="handing" :route="step?.route" :from="step?.from" :hand-over="acts.handOver" />
    <OtherDocument v-if="read" :id="read.document" :key="read.id" v-model="reading" :title="read.title" :version="read.version" />
  </Page>
</template>

<style scoped>
.person { display: inline-flex; align-items: center; gap: var(--ui-space-2); }
.due { display: inline-flex; align-items: center; gap: var(--ui-space-1); white-space: nowrap; }
.due[data-late] { color: var(--ui-danger); font-weight: var(--ui-weight-medium); }
/* On a phone the two times stand under each other: until when, and how long already. */
.lasting { display: none; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
/* And of what was decided the day is enough. */
.day { display: none; }
@container (max-width: 34rem) { .lasting { display: block; text-align: end; } .when { display: none; } .day { display: inline; } }
</style>
