<script setup lang="ts">
// Feedback recipe (D211): what the users sent with FeedbackCapture, worked through in the application itself.
// Beside the list stands the report that is open; a decision about it takes it out of its view and goes on to
// the next one. For administrators only: the route asks for the role, and the server does.
import { computed, onScopeDispose, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
// In a project: import type { Feedback, FeedbackStatus } from '@/api/api'
import type { Feedback, FeedbackStatus } from '@/fake/api'
import { useAgentAction } from '../../ui/agent/registry'
import Button from '../../ui/Button/Button.vue'
import EmptyState from '../../ui/EmptyState/EmptyState.vue'
import Page from '../../ui/Page/Page.vue'
import PageHeader from '../../ui/PageHeader/PageHeader.vue'
import Panes, { type PaneName } from '../../ui/Panes/Panes.vue'
import Skeleton from '../../ui/Skeleton/Skeleton.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import { errorText } from '../../ui/submit'
import { updateFeedback } from './actions'
import { messages } from './messages'
import ReportList from './ReportList.vue'
import ReportPane from './ReportPane.vue'
import { codeOf, views } from './reports'
import { useDecisions } from './useDecisions'
import { useReports } from './useReports'

// Global scope merges the folder's messages into the app's, so one t resolves page and ui.* keys.
const { t } = useI18n({ useScope: 'global', messages })
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const single = computed(() => panes.value?.room === 'narrow')
const reports = useReports(() => single.value)
const { view, list, open, none, show, to, countOf } = reports
const { decide, update } = useDecisions()

const tabs = computed(() => views.map((value) => ({ value, label: t(`feedback.views.${value}`), count: countOf(value), to: to(value) })))
const pane = computed<PaneName>({ get: () => (single.value && open.value === undefined ? 'list' : 'main'), set: (next) => { if (next === 'list' && single.value) show(undefined) } })
const refused = computed(() => (list.items.value.length === 0 ? list.error.value : undefined))
const known = computed(() => list.items.value.find(({ id }) => id === open.value))

let here = true
onScopeDispose(() => { here = false })
const rows = useTemplateRef<InstanceType<typeof ReportList>>('rows')
/** Goes on first, so that nothing beside the list goes empty in between; on a phone the list comes back. */
async function onDecide(report: Feedback, status: FeedbackStatus, doneIn: string): Promise<void> {
  if (single.value) show(undefined)
  else if (view.value !== 'all' && known.value) rows.value?.next()
  await decide(report, status, doneIn, () => { if (here && !single.value) show(report.id) })
}
useAgentAction(updateFeedback, ({ id, priority, ...fields }) => update(String(id), { ...fields, ...(priority === undefined ? {} : { priority: Number(priority) }) }))
</script>

<template>
  <Page width="fill" data-page="feedback.list">
    <PageHeader :title="t('feedback.title')">
      <template v-if="!none && !refused" #tabs><Tabs :items="tabs" :model-value="view" :label="t('feedback.title')" /></template>
    </PageHeader>
    <EmptyState v-if="codeOf(refused) === 'forbidden'" kind="no-access" :title="t('feedback.denied')" :description="t('feedback.deniedText')" />
    <EmptyState v-else-if="refused" kind="failed" :title="t('feedback.failed')" :description="errorText(refused, t)"><template #action><Button @click="list.retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
    <EmptyState v-else-if="none" kind="first-use" :title="t('feedback.empty.first')" :description="t('feedback.empty.firstText')" />
    <Panes v-else ref="panes" v-model="pane" covers="opened" remember="feedback.panes" :list="{ label: t('feedback.title'), size: 24, min: 18, max: 34 }" :main="{ label: t('feedback.keys.group'), of: open }">
      <template #list><ReportList ref="rows" :reports="reports" :single="single" /></template>
      <template #main>
        <ReportPane v-if="open !== undefined" :id="open" :key="open" :known="known" :single="single" :update="update" @decide="onDecide" @back="show(undefined)" />
        <Skeleton v-else-if="list.loading.value" :lines="6" />
        <!-- Why, the list says. -->
        <EmptyState v-else class="alone" kind="all-clear" :title="t('feedback.empty.open')" />
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone { margin-block: auto; }
</style>
