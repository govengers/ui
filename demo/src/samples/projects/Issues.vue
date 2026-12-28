<script setup lang="ts">
// Issues: the board for the stand-up, the list for planning, one address for both. The issue that is
// open stands beside them; on a phone it is a page of its own. The headline answers what each
// tab is opened to find out.
import { computed, provide, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import DetailDrawer from '../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { useShortcuts } from '../../../../ui/shortcuts'
import { keepWay } from '../../../../ui/way'
import { to } from './areas'
import IssueBrief from './issue/IssueBrief.vue'
import IssueFoot from './issue/IssueFoot.vue'
import { provideTalk } from './issue/talk'
import IssuesBoard from './issues/IssuesBoard.vue'
import IssuesLead from './issues/IssuesLead.vue'
import IssuesList from './issues/IssuesList.vue'
import QuickPick, { quickPick } from './issues/QuickPick.vue'
import { provideIssuesView, tabs } from './issues/view'
import { titled } from './parts/text'
import { useRoom } from './room'
import type { IssueRecord } from './server/reads'
import { live } from './world'

const { t } = useI18n()
const router = useRouter()
const view = provideIssuesView()
const lead = useLive(live.issueLead)

const items = computed(() => tabs.map((value) => {
  const number = value === 'current' || value === 'next' ? view.cycles[value] : null
  const label = value === 'current' || value === 'next' ? number === null ? t(`projects.board.${value === 'current' ? 'thisCycle' : 'nextCycle'}`) : t('projects.board.cycle', { number }) : t(`projects.board.${value === 'backlog' ? 'backlogTab' : value === 'open' ? 'all' : 'triage'}`)
  return { value, label, count: view.counts?.[value] }
}))

const body = useTemplateRef<HTMLElement>('body')
/** With less there is no room for a pane, and none for a board of its own height. */
const wide = useRoom(body, 40)
watch(wide, (room) => { view.asPage = !room }, { immediate: true })
// A link with an open issue leads to its page there, too.
watch(() => view.asPage && view.open, (id) => { if (id) void router.replace(to('issue', { params: { id } })!) })

const talk = provideTalk()
watch(() => view.open, () => { talk.editing = null })

/** The next report takes the place of one that was answered here. One that a colleague answered stays in view. */
const answered = ref<string | null>(null)
let among: readonly string[] = []
watch([() => view.ids, answered], () => {
  const { open, ids } = view
  if (open === null || ids.includes(open)) among = ids
  else if (answered.value === open && view.tab === 'triage') view.open = ids[among.indexOf(open)] ?? ids.at(-1) ?? null
})

// The page of an issue goes through the same ones, and leads back to this one.
onBeforeRouteLeave((_, from) => keepWay('issues', { address: from.fullPath, ids: [...view.ids], before: 0, total: view.ids.length, size: 0, query: {} }))

const quick = useTemplateRef('quick')
provide(quickPick, (field, issues, element) => quick.value?.ask(field, issues, element))

useShortcuts(() => t('projects.nav.issues'), () => [
  { keys: 'v', label: t(view.layout === 'board' ? 'projects.board.toList' : 'projects.board.toBoard'), when: view.hasBoard, run: () => { view.layout = view.layout === 'board' ? 'list' : 'board' } },
  { keys: '/', label: t('projects.board.search'), run: () => body.value?.querySelector<HTMLInputElement>('input[type="search"]')?.focus() },
  { keys: 'o', label: t('projects.board.openPage'), when: view.open !== null, run: () => { if (view.open !== null) void router.push(to('issue', { params: { id: view.open } })!) } },
])
</script>

<template>
  <Page :width="wide ? 'fill' : 'full'" data-page="issues">
    <PageHeader :title="t('projects.nav.issues')" :loading="!lead.data.value && !lead.error.value && 'title'">
      <template #title><IssuesLead v-if="lead.data.value" :lead="lead.data.value" :next="view.cycles.next" /><template v-else>{{ t('projects.nav.issues') }}</template></template>
      <template #tabs><Tabs v-model="view.tab" :items="items" :label="t('projects.board.tabs')" /></template>
    </PageHeader>
    <div ref="body" class="body">
      <DetailDrawer v-model="view.open" :ids="view.ids" :target="live.issue" sync-query :title="(record: IssueRecord) => titled(record.issue.title)" :gone="t('projects.issue.gone', { id: view.open })" :to="(id) => to('issue', { params: { id } })!">
        <template #list>
          <IssuesBoard v-if="view.layout === 'board'" :key="view.tab" />
          <IssuesList v-else :key="`${view.tab} list`" />
        </template>
        <template #status="{ item }"><span class="id">{{ item.issue.id }}</span></template>
        <template #default="{ item }"><IssueBrief :record="item" /></template>
        <template #actions="{ item }"><IssueFoot :issue="item.issue" @deleted="view.open = null" @answered="answered = item.issue.id" /></template>
      </DetailDrawer>
      <QuickPick ref="quick" />
    </div>
  </Page>
</template>

<style scoped>
.body { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); min-width: 0; }
.id { color: var(--ui-muted); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
</style>
