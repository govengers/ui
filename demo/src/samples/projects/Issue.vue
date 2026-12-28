<script setup lang="ts">
// One issue on a page of its own: what it says and what was said on the left, its plan and what hangs
// on it on the right. Where there is less room it is one column, the same as the pane beside the board.
import { computed, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import RecordNav from '../../../../ui/blocks/RecordNav/RecordNav.vue'
import Button from '../../../../ui/Button/Button.vue'
import Card from '../../../../ui/Card/Card.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import EmptyState from '../../../../ui/EmptyState/EmptyState.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { useShortcuts } from '../../../../ui/shortcuts'
import { backTo } from '../../../../ui/way'
import { to } from './areas'
import { useCommands } from './commands'
import { useIssueActions } from './issue/actions'
import IssueAge from './issue/IssueAge.vue'
import IssueBody from './issue/IssueBody.vue'
import IssueBrief from './issue/IssueBrief.vue'
import IssueComment from './issue/IssueComment.vue'
import IssueLinks from './issue/IssueLinks.vue'
import IssuePlan from './issue/IssuePlan.vue'
import { provideTalk } from './issue/talk'
import IssueHistory from './parts/IssueHistory.vue'
import { useStanding } from './parts/standing'
import { titled } from './parts/text'
import { useRoom } from './room'
import { live } from './world'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const router = useRouter()
const { explain } = useCommands()
const { sentenceOf } = useStanding()
const { data: record, error, retry } = useLive(live.issue, () => ({ id: props.id }))

const issue = computed(() => (record.value?.issue.id === props.id ? record.value.issue : undefined))
const gone = computed(() => (error.value as { status?: number } | null | undefined)?.status === 404)
const wide = useRoom(useTemplateRef<HTMLElement>('page'), 52)

const talk = provideTalk()
watch(() => props.id, () => { talk.editing = null })

/** The list it was opened from, as it was left. */
const up = computed(() => backTo('issues', router.resolve(to('issues')!).fullPath, props.id))
const { actions } = useIssueActions(() => issue.value, talk, { deleted: () => void router.push(up.value) })
useShortcuts(() => t('projects.nav.issue'), () => actions.value.filter(({ primary }) => primary).map(({ label, run }) => ({ keys: 'mod+enter' as const, label, run: () => run?.() })))
</script>

<template>
  <Page data-page="issue">
    <PageHeader :title="gone ? t('projects.nav.issue') : issue?.title ?? id" :back="up" :back-label="t('projects.nav.issues')" :subtitle="issue && sentenceOf(issue)" :loading="!issue && !error" :actions="actions">
      <template #nav><RecordNav of="issues" :id="id" :to="(other) => to('issue', { params: { id: other } })!" /></template>
      <template v-if="issue" #title><button type="button" class="title" @click="talk.editing = 'title'">{{ titled(issue.title) }}</button></template>
      <template v-if="issue" #status><span class="id">{{ id }}</span><CopyButton v-if="wide" :value="id" :label="t('projects.issue.copyId')" icon-only /></template>
    </PageHeader>
    <EmptyState v-if="gone" kind="not-found" :title="t('projects.issue.gone', { id })" :description="t('projects.issue.goneText')"><template #action><Button :to="up">{{ t('projects.nav.issues') }}</Button></template></EmptyState>
    <EmptyState v-else-if="error && !issue" kind="failed" :description="explain(error)"><template #action><Button @click="retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
    <div v-else ref="page" class="issue" :data-wide="wide || undefined">
      <Card class="body">
        <template v-if="record && issue">
          <template v-if="wide">
            <IssueBody :issue="issue" />
            <IssueHistory :entries="record.entries" :limit="20" />
            <IssueComment :record="record" />
          </template>
          <IssueBrief v-else :record="record" :limit="20" />
        </template>
        <Skeleton v-else :lines="8" aria-busy="true" />
      </Card>
      <aside v-if="wide" class="side" :aria-label="t('projects.issue.plan')">
        <template v-if="record && issue">
          <IssuePlan :issue="issue" />
          <IssueAge :issue="issue" />
          <IssueLinks :record="record" />
        </template>
        <Skeleton v-else :lines="7" aria-busy="true" />
      </aside>
    </div>
  </Page>
</template>

<style scoped>
.issue { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-page-p); }
.issue[data-wide] { grid-template-columns: minmax(0, 1fr) 20rem; }
.body :deep(.ui-card__body) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
/* In one column the end is far away: the next word can be written from anywhere. */
.issue:not([data-wide]) :deep(.ui-composer) { position: sticky; inset-block-end: var(--ui-sticky-bottom); z-index: 1; margin-block: calc(-1 * var(--ui-space-2)); padding-block: var(--ui-space-2); background: var(--ui-card-ground); }
/* What takes the focus is not left under it. */
.issue:not([data-wide]) :deep(:is(a, button, input)) { scroll-margin-block-end: 5rem; }
.side { position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-page-p)); display: grid; align-content: start; gap: var(--ui-space-5); }
/* The title is the way to change it: it looks like one until somebody comes near. */
.title { margin: 0; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; letter-spacing: inherit; text-align: start; text-wrap: inherit; cursor: text; }
.id { color: var(--ui-muted); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
</style>
