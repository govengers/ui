<script setup lang="ts">
// What somebody changed in a document: both versions clause by clause, and the list of the changes
// with what each comes to. Whoever has to decide does so here, and what goes back quotes the change
// that is open.
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import type { DiffChange } from '../../../../../ui/blocks/Diff/diff'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { formatBytes } from '../../../../../ui/format'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText, useSubmit } from '../../../../../ui/submit'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import SendBackDialog from '../desk/SendBackDialog.vue'
import { useDecisions } from '../desk/useDecisions'
import { documentAt } from '../document/address'
import type { Id } from '../model/types'
import { sheetsOf } from '../papers'
import AnswerButtons from '../parts/AnswerButtons.vue'
import { useWidth } from '../parts/panes'
import { liveryOf } from '../sheets/livery'
import { covered, useHome } from '../shell/frame'
import '../sheets/faces.css'
import { useSeen } from './seen'
import { useComparison } from './useComparison'
import VersionChoice from './VersionChoice.vue'
import WithoutText from './WithoutText.vue'

const props = defineProps<{ id: Id }>()
const { t, locale } = useI18n()
const router = useRouter()
const { read, data, from, to, before, after, choose, change } = useComparison(() => props.id)
useHome(() => data.value?.document)
const seen = useSeen(() => `${props.id}/${from.value?.number}/${to.value?.number}`)
const diff = useTemplateRef('diff')
/** It opens at the first change, or at the one the address names; who has read some of them already is not taken back to the first. */
watch(() => data.value !== undefined && before.value !== null && after.value !== null && `${from.value?.number}/${to.value?.number}`, async (ready) => {
  if (!ready || (seen.value.length > 0 && change.value === undefined)) return
  await nextTick()
  diff.value?.show()
  const opened = diff.value?.current()?.id
  // The typeface of the paper comes later and moves the lines: who has not gone on meanwhile still sees the change.
  await new Promise(requestAnimationFrame)
  await document.fonts?.ready
  if (opened !== undefined && diff.value?.current()?.id === opened) diff.value.show()
}, { immediate: true, flush: 'post' })

/** What it is printed in. */
const face = computed(() => (to.value?.paper ? liveryOf(sheetsOf(to.value.paper)[0]!.from).face : undefined))

// ---- the decision, when it is about the version on the right ----
const task = computed(() => (data.value?.task && to.value?.number === data.value.document.version ? data.value.task : null))
let here = true
onBeforeRouteLeave(() => { here = false })
/** Back to where the person came from: the desk opens what waits next. Who has gone on meanwhile stays there. */
function decided(): void {
  if (!here) return
  const { back } = router.options.history.state
  void router.push(typeof back === 'string' && back.startsWith('/desk') ? { name: 'desk' } : documentAt(props.id))
}
const decisions = useDecisions({ decided, undone: () => undefined, open: () => true })
const approval = useSubmit(() => decisions.approve(task.value!))
const sendingBack = ref(false)
const quote = ref<string>()
/** "4 Notice: twelve became six.", as the reason begins with it. */
function said({ kind, title, places = [] }: DiffChange): string {
  const words = (which: 'removed' | 'added'): string => places.flat().filter((segment) => segment.kind === which).map(({ text }) => text.trim()).join(', ')
  const [was, now] = [words('removed'), words('added')]
  // Of a long passage the list has only the beginning: half a sentence is no quote.
  const whole = was && now && !`${was}${now}`.includes('…')
  return t(`documents.compare.quote.${kind !== 'changed' ? kind : whole ? 'changed' : 'reworded'}`, { title, was, now })
}
/** Whoever has read on past the change that is marked does not send back that one. */
function inSight(): boolean {
  const { top = 0, bottom = 0 } = document.querySelector('[data-page="compare"] [data-change][data-current]')?.getBoundingClientRect() ?? {}
  return bottom >= 0 && top <= window.innerHeight
}
function sendBack(): void {
  const open = diff.value?.current()
  quote.value = open && inSight() ? `${said(open)} ` : undefined
  sendingBack.value = true
}
/** One text on a phone: the way through it and the answer are where the thumb is, in place of the areas. */
const page = useTemplateRef<InstanceType<typeof Page>>('page')
const width = useWidth(computed(() => (page.value?.$el as HTMLElement | undefined) ?? null))
const narrow = computed(() => width.value > 0 && width.value < 40)
watchEffect(() => { covered.value = narrow.value })
onBeforeUnmount(() => { covered.value = false })
const approve = computed(() => t('documents.desk.approveVersion', { n: to.value?.number }))
const actions = computed((): PageAction[] => (task.value === null || narrow.value ? [] : [
  { label: approve.value, primary: true, action: 'approveDocument', loading: approval.busy.value, run: () => void approval.submit() },
  { label: t('documents.desk.sendBack'), run: sendBack },
]))
const free = computed(() => task.value !== null && !sendingBack.value)
useShortcuts(() => t('documents.document.keys.group'), () => [
  { keys: 'a', label: t('documents.document.keys.approve'), run: () => void approval.submit(), when: free.value },
  { keys: 'r', label: t('documents.document.keys.sendBack'), run: sendBack, when: free.value },
])
/** The line that stays at the top once the page is scrolled, as it is from the start, says of what. */
const title = computed(() => (data.value ? t('documents.compare.of', { title: data.value.document.title }) : t('documents.compare.title')))
const missing = computed(() => (read.error.value as { status?: number } | undefined)?.status === 404)
</script>

<template>
  <Page ref="page" width="full" data-page="compare" :data-title="data && title" :class="{ answered: narrow && task }">
    <EmptyState v-if="missing" kind="not-found" page :title="t('documents.document.notFound', { id })" :description="t('documents.document.notFoundText')"><template #action><Button :to="{ name: 'desk' }">{{ t('documents.document.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="title" :back="documentAt(id)" :back-label="data?.document.title ?? id" :actions="actions"><template #title>{{ t('documents.compare.title') }}</template></PageHeader>
      <!-- On paper there is no way back that would name it. -->
      <p v-if="data" class="of" aria-hidden="true">{{ data.document.title }}</p>
      <Banner v-if="approval.error.value" variant="danger">{{ approval.error.value }}</Banner>
      <Banner v-if="data && read.error.value" variant="danger">{{ t('documents.document.stale') }} {{ errorText(read.error.value, t) }}<template #action><Button size="sm" @click="read.retry()">{{ t('ui.retry') }}</Button></template></Banner>
      <EmptyState v-if="data && data.versions.length === 1" kind="all-clear" :title="t('documents.compare.one')" :description="t('documents.compare.oneText')"><template #action><Button :to="documentAt(id)">{{ t('documents.compare.toDocument') }}</Button></template></EmptyState>
      <WithoutText v-else-if="data && from && to && (before === null || after === null)" :title="data.document.title" :versions="[from, to]">
        <template #default="{ side }"><VersionChoice :side="side" :versions="data.versions" :in-force="data.document.inForce" :model-value="side === 'from' ? from : to" :other="side === 'from' ? to : from" @update:model-value="({ number }) => choose(side, number)" /></template>
      </WithoutText>
      <!-- They are read as they are printed: on paper, in the typeface of whoever wrote them. -->
      <Diff
        v-else ref="diff" v-model:seen="seen" v-model:part="change" page-keys paper :style="{ '--ui-font-diff': face }" :before="before ?? ''" :after="after ?? ''"
        :loading="!data && !read.error.value" :error="read.error.value && !data ? errorText(read.error.value, t) : undefined" @retry="read.retry()"
      >
        <template v-for="(slot, side) in ({ from: 'beforeLabel', to: 'afterLabel' } as const)" :key="side" #[slot]="{ narrow }">
          <VersionChoice v-if="data && from && to" :side="side" :short="narrow" :versions="data.versions" :in-force="data.document.inForce" :model-value="side === 'from' ? from : to" :other="side === 'from' ? to : from" @update:model-value="({ number }) => choose(side, number)" />
          <Skeleton v-else shape="rect" :width="narrow ? '6rem' : '16rem'" height="var(--ui-control-h)" />
        </template>
        <template v-if="from && to" #same>{{ t('documents.compare.same', { a: from.number, b: to.number }) }} {{ from.size === to.size ? '' : t('documents.compare.sizes', { a: formatBytes(from.size, locale), b: formatBytes(to.size, locale) }) }} <template v-if="to.note">{{ t('documents.compare.why', { person: to.byName, text: to.note }) }}</template></template>
      </Diff>
      <ActionBar v-if="narrow && task" class="answers"><AnswerButtons :approve="approve" :busy="approval.busy.value" @approve="approval.submit" @send-back="sendBack" /></ActionBar>
      <SendBackDialog v-if="task?.route" v-model="sendingBack" :item="task" :send-back="decisions.sendBack" :quote="quote" />
    </template>
  </Page>
</template>

<style scoped>
@media not print { .of { display: none; } }
/* The way from change to change stands on the bar with the answers. */
.answered > :deep(.ui-diff) { --ui-sticky-bottom: calc(var(--ui-control-h) + 2 * var(--ui-space-3) + env(safe-area-inset-bottom, 0px)); }
/* Both bars go from edge to edge. */
.answered > :deep(.ui-diff .ui-diff__bar) { margin-inline: calc(-1 * var(--ui-page-p)); padding-inline: var(--ui-page-p); }
.answers { padding-block-end: calc(var(--ui-space-3) + env(safe-area-inset-bottom, 0px)); }
</style>
