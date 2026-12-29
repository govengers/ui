<script setup lang="ts">
// One issue on a page of its own: what somebody asks of the person, what it says and what was said on the
// left, its plan and what hangs on it on the right. Where there is less room it is one column, the same as the pane beside the board.
import { computed, useTemplateRef } from 'vue'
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
import { useUnread } from '../../../../ui/steady'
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
import { useTalk } from './issue/talk'
import AcceptFields from './parts/AcceptFields.vue'
import AskedBox from './parts/Asked.vue'
import IssueHistory from './parts/IssueHistory.vue'
import Said from './parts/Said.vue'
import { useAsked } from './parts/asked'
import { provideLevel } from './parts/level'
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
const asked = useAsked(() => (issue.value ? record.value : undefined))
const gone = computed(() => (error.value as { status?: number } | null | undefined)?.status === 404)
const page = useTemplateRef<HTMLElement>('page')
const wide = useRoom(page, 52)
/** A phone has no room for the fields of the plan over the text. */
const roomy = useRoom(page, 30)

provideLevel(2)
const talk = useTalk()
const begun = computed(() => talk.of(props.id))

/** The list it was opened from, as it was left. */
const up = computed(() => backTo('issues', router.resolve(to('issues')!).fullPath, props.id))
const { actions, steady } = useIssueActions(() => (issue.value ? record.value : undefined), talk, { deleted: () => void router.push(up.value) })
/** On a phone the title needs the width; a press on it opens the same fields. */
const inHead = computed(() => (roomy.value ? actions.value : actions.value.map((action) => (action.icon === 'pencil' ? { ...action, folded: true } : action))))
const isUnread = useUnread(() => `${props.id} ${actions.value.find(({ primary }) => primary)?.label}`)
useShortcuts(() => t('projects.nav.issue'), () => actions.value.filter(({ primary }) => primary).map(({ label, run }) => ({ keys: 'mod+enter' as const, label, run: () => {
  const { pending } = begun.value
  // An answer that waits for its word is that one, wherever the focus is.
  if (pending) talk.ask(props.id, pending)
  else if (!isUnread()) run?.()
} })))
</script>

<template>
  <Page data-page="issue">
    <PageHeader :title="gone ? t('projects.nav.issue') : issue?.title ?? id" :back="up" :back-label="t('projects.nav.issues')" :subtitle="issue && sentenceOf(issue)" :loading="!issue && !error" :actions="inHead" v-bind="steady">
      <template #nav><RecordNav of="issues" :id="id" :to="(other) => to('issue', { params: { id: other } })!" /></template>
      <template v-if="issue" #title><button type="button" class="title" @click="begun.editing = 'title'">{{ titled(issue.title) }}</button></template>
      <template v-if="issue" #subtitle><Said :text="sentenceOf(issue)" leads /></template>
      <template v-if="issue" #status><span class="id">{{ id }}</span><CopyButton v-if="wide" :value="id" :label="t('projects.issue.copyId')" icon-only /></template>
    </PageHeader>
    <EmptyState v-if="gone" kind="not-found" :title="t('projects.issue.gone', { id })" :description="t('projects.issue.goneText')"><template #action><Button :to="up">{{ t('projects.nav.issues') }}</Button></template></EmptyState>
    <EmptyState v-else-if="error && !issue" kind="failed" :description="explain(error)"><template #action><Button @click="retry()">{{ t('ui.retry') }}</Button></template></EmptyState>
    <div v-else ref="page" class="issue" :data-panes="wide || undefined">
      <Card class="body">
        <template v-if="record && issue">
          <template v-if="wide">
            <AskedBox v-if="asked" :asked="asked" />
            <IssueBody v-if="issue.status !== 'triage' || issue.text || begun.editing" :issue="issue" />
            <IssueHistory :entries="record.entries" :except="asked?.told" :limit="20" />
            <IssueComment :record="record" stays />
          </template>
          <IssueBrief v-else :record="record" :limit="20" stays :folds="!roomy" />
        </template>
        <Skeleton v-else :lines="8" aria-busy="true" />
      </Card>
      <aside v-if="wide" :aria-label="t('projects.issue.plan')">
        <div class="side">
          <AcceptFields v-if="record && issue?.status === 'triage'" :record="record" />
          <template v-else-if="record && issue">
            <IssuePlan :issue="issue" />
            <IssueAge :issue="issue" />
            <IssueLinks :record="record" />
          </template>
          <Skeleton v-else :lines="7" aria-busy="true" />
        </div>
      </aside>
    </div>
  </Page>
</template>

<style scoped>
.issue { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-page-p); }
/* All in the wide column ends where the history does; the plan takes what is left of a wide screen. */
.issue { --issue-line: 40rem; }
.issue[data-panes] { grid-template-columns: minmax(0, 1fr) clamp(20rem, 100% - var(--issue-line) - 3.5rem, 28rem); align-items: stretch; }
.issue[data-panes] > .body :deep(.ui-card__body) > * { max-width: var(--issue-line); }
/* A short text has a low card; where the blocks touch it goes down to the end of the row. */
@container not style(--ui-page-blocks: touch) { .issue[data-panes] > .body { align-self: start; } }
.body :deep(.ui-card__body) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
/* What takes the focus is not left under the field that stays. */
.issue :deep(:is(a, button, input)) { scroll-margin-block-end: 9rem; }
.side { position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-page-p)); display: grid; align-content: start; gap: var(--ui-space-5); }
/* The title is the way to change it: it looks like one until somebody comes near. */
.title { margin: 0; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; letter-spacing: inherit; text-align: start; text-wrap: balance; cursor: text; }
.id { color: var(--ui-muted); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
</style>
