<script setup lang="ts">
// One issue on a page of its own: what it says and what was said on the left, its plan and what
// hangs on it on the right. On a phone the plan is one line that opens as a sheet.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useLive } from '@/api/vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Card from '../../../../ui/Card/Card.vue'
import Dialog from '../../../../ui/Dialog/Dialog.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../ui/PageHeader/PageActions.vue'
import Sheet from '../../../../ui/Sheet/Sheet.vue'
import Skeleton from '../../../../ui/Skeleton/Skeleton.vue'
import { toast } from '../../../../ui/Toast/toast'
import { useShortcuts } from '../../../../ui/shortcuts'
import { to } from './areas'
import { useCommands } from './commands'
import { useDirectory } from './directory'
import IssueComment from './issue/IssueComment.vue'
import IssueEdit from './issue/IssueEdit.vue'
import IssueFields from './issue/IssueFields.vue'
import IssueLinks from './issue/IssueLinks.vue'
import Mark from './Mark.vue'
import IssueFacts from './parts/IssueFacts.vue'
import IssueHistory from './parts/IssueHistory.vue'
import IssueText from './parts/IssueText.vue'
import { useSteady } from './parts/steady'
import { nextStep } from './parts/step'
import { useRoom } from './room'
import { openQuestion } from './rules/today'
import { useWords } from './words'
import { live } from './world'

const props = defineProps<{ id: string }>()
const { t } = useI18n()
const router = useRouter()
const { me, firstNameOf } = useDirectory()
const { updateIssue, approveReview, requestChanges, deleteIssue, explain } = useCommands()
const words = useWords()
const { data: record, error, retry } = useLive(live.issue, () => ({ id: props.id }))
const flow = useLive(live.flow, () => ({}))

const issue = computed(() => record.value?.issue)
const gone = computed(() => (error.value as { status?: number } | null | undefined)?.status === 404)
const wide = useRoom(useTemplateRef<HTMLElement>('page'), 52)
const editing = ref(false)
const planning = ref(false)
const deleting = ref(false)
const word = ref('')
const comment = useTemplateRef<InstanceType<typeof IssueComment>>('comment')
watch(() => props.id, () => { editing.value = false; planning.value = false; word.value = '' })

const question = computed(() => (record.value && me.value ? openQuestion(record.value.entries, me.value) : undefined))
const label = computed(() => (question.value ? t('projects.request.answer', { name: firstNameOf(question.value.by) }) : t('projects.issue.comment')))
/** Longer in progress than 85 of 100 were. */
const late = computed(() => {
  const most = flow.data.value?.most
  return issue.value && ['doing', 'review'].includes(issue.value.status) && issue.value.age !== null && most != null && issue.value.age > most ? { days: words.days(issue.value.age), most: words.days(most) } : undefined
})

const step = computed(() => (issue.value ? nextStep(issue.value, me.value?.id) : undefined))
const steady = useSteady(() => step.value?.word)
async function go(): Promise<void> {
  if (!issue.value || !step.value || !steady()) return
  const answer = step.value.action === 'approveReview' ? await approveReview(issue.value, word.value.trim()) : await updateIssue(issue.value, { status: step.value.to })
  if (answer !== undefined && step.value?.action === 'approveReview') word.value = ''
}
async function sendBack(): Promise<void> {
  if (!issue.value) return
  if (word.value.trim() === '') return comment.value?.ask(t('projects.request.changesMissing', { name: firstNameOf(issue.value.assignee) }))
  if (await requestChanges(issue.value, word.value.trim()) !== undefined) word.value = ''
}
async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.href)
    toast({ message: t('projects.issue.linkCopied', { id: props.id }) })
  } catch {
    toast({ message: t('projects.issue.linkFailed'), variant: 'danger' })
  }
}
const removing = ref(false)
async function remove(): Promise<void> {
  if (!issue.value) return
  removing.value = true
  const done = await deleteIssue(issue.value)
  removing.value = false
  deleting.value = false
  if (done !== undefined) void router.push(up.value.to)
}

const up = computed(() => (to('issues') ? { to: to('issues')!, label: t('projects.nav.issues') } : { to: to('today')!, label: t('projects.nav.today') }))
const actions = computed<PageAction[]>(() => {
  if (!issue.value || editing.value) return []
  return [
    ...(step.value?.action === 'approveReview' ? [{ label: t('projects.request.changes'), action: 'requestChanges', run: () => void sendBack() }] : []),
    { label: t('projects.issue.edit'), icon: 'pencil' as const, run: () => { editing.value = true } },
    { label: t('projects.issue.copyLink'), icon: 'link' as const, folded: true, run: () => void copyLink() },
    { label: t('projects.issue.delete'), icon: 'trash' as const, danger: true, action: 'deleteIssue', run: () => { deleting.value = true } },
    ...(step.value ? [{ label: t(`projects.issue.${step.value.word}`), primary: true, action: step.value.action, run: () => void go() }] : []),
  ]
})

useShortcuts(() => t('projects.nav.issue'), () => [
  { keys: 'r', label: label.value, run: () => comment.value?.ask() },
  ...(step.value ? [{ keys: 'mod+enter' as const, label: t(`projects.issue.${step.value.word}`), run: () => void go() }] : []),
])
</script>

<template>
  <Page data-page="issue">
    <PageHeader v-if="gone" :title="t('projects.issue.gone', { id })" :subtitle="t('projects.issue.goneText')" :back="up.to" :back-label="up.label" />
    <template v-else>
      <PageHeader :title="issue?.title ?? id" :subtitle="error ? undefined : id" :back="up.to" :back-label="up.label" :loading="!issue && !error" :actions="actions">
        <template v-if="issue && !wide" #status><Mark kind="status" :value="issue.status" /></template>
      </PageHeader>
      <Banner v-if="error" variant="danger">{{ explain(error) }}<template #action><Button size="sm" @click="retry()">{{ t('ui.retry') }}</Button></template></Banner>
      <div v-else ref="page" class="issue">
        <button v-if="issue && !wide && !editing" type="button" class="plan" aria-haspopup="dialog" @click="planning = true"><IssueFacts :issue="issue" :without="['id', 'status']" /><Icon name="chevron-right" /></button>
        <Card class="body">
          <template v-if="record && issue">
            <IssueEdit v-if="editing" :issue="issue" @close="editing = false" />
            <template v-else>
              <IssueText v-if="issue.text" :issue="issue" />
              <p v-else class="none">{{ t('projects.issue.noText') }} <Button size="sm" @click="editing = true">{{ t('projects.issue.write') }}</Button></p>
              <IssueHistory :entries="record.entries" :limit="20" />
              <IssueComment ref="comment" v-model="word" :issue="issue" :label="label" />
            </template>
          </template>
          <Skeleton v-else :lines="8" aria-busy="true" />
        </Card>
        <aside v-if="wide" class="side" :aria-label="t('projects.issue.plan')">
          <template v-if="record && issue">
            <IssueFields :issue="issue" />
            <p v-if="late" class="late">{{ t('projects.issue.age', late) }}</p>
            <IssueLinks :record="record" />
          </template>
          <Skeleton v-else :lines="7" aria-busy="true" />
        </aside>
      </div>
    </template>

    <Sheet v-if="record && issue && !wide" v-model="planning" :title="t('projects.issue.plan')">
      <div class="side"><IssueFields :issue="issue" /><p v-if="late" class="late">{{ t('projects.issue.age', late) }}</p><IssueLinks :record="record" /></div>
    </Sheet>
    <Dialog v-if="issue" v-model="deleting" variant="danger" size="sm" :title="t('projects.issue.deleteAsk', { id: issue.id })" :description="t('projects.issue.deleteText', { title: issue.title })" :busy="removing">
      <template #actions>
        <Button @click="deleting = false">{{ t('projects.issue.cancel') }}</Button>
        <Button variant="danger" data-action="deleteIssue" :loading="removing" @click="remove">{{ t('projects.issue.delete') }}</Button>
      </template>
    </Dialog>
  </Page>
</template>

<style scoped>
.issue { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-page-p); }
.issue:has(> .side) { grid-template-columns: minmax(0, 1fr) 20rem; }
.body :deep(.ui-card__body) { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
.side { display: grid; align-content: start; gap: var(--ui-space-5); }
aside.side { position: sticky; inset-block-start: calc(var(--ui-sticky-top) + var(--ui-page-p)); }
.none { display: flex; align-items: center; gap: var(--ui-space-3); color: var(--ui-muted); }
.late { padding: var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); font-size: var(--ui-text-sm); }
/* The plan in one or two lines, which open it. */
.plan { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
</style>
