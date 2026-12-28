<script setup lang="ts">
// What somebody changed in a document: both versions clause by clause, and the list of the changes
// with what each comes to. Whoever has to decide does so here, and what goes back quotes the change
// that is open.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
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
import { liveryOf } from '../sheets/livery'
import { useHome } from '../shell/frame'
import '../sheets/faces.css'
import { useSeen } from './seen'
import { useComparison } from './useComparison'
import VersionChoice from './VersionChoice.vue'
import WithoutText from './WithoutText.vue'

const props = defineProps<{ id: Id }>()
const { t, locale } = useI18n()
const router = useRouter()
const { read, data, from, to, before, after, choose } = useComparison(() => props.id)
useHome(() => data.value?.document)
const seen = useSeen(() => `${props.id}/${from.value?.number}/${to.value?.number}`)
const diff = useTemplateRef('diff')
/** It opens at the first change; who has read some of them already stands where they were. */
watch(() => data.value !== undefined && before.value !== null && after.value !== null && `${from.value?.number}/${to.value?.number}`, async (ready) => {
  if (!ready || seen.value.length > 0) return
  await nextTick()
  diff.value?.show(0)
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
const decisions = useDecisions({ decided, undone: () => undefined })
const approval = useSubmit(() => decisions.approve(task.value!))
const sendingBack = ref(false)
const quote = ref<string>()
/** "4 Notice: twelve became six.", as the reason begins with it. */
function said({ kind, title, places = [] }: DiffChange): string {
  const words = (which: 'removed' | 'added'): string => places.flat().filter((segment) => segment.kind === which).map(({ text }) => text.trim()).join(', ')
  const [was, now] = [words('removed'), words('added')]
  return t(`documents.compare.quote.${kind !== 'changed' ? kind : was && now ? 'changed' : 'reworded'}`, { title, was, now })
}
function sendBack(): void {
  const change = diff.value?.current()
  quote.value = change && `${said(change)} `
  sendingBack.value = true
}
const actions = computed((): PageAction[] => (task.value === null ? [] : [
  { label: t('documents.desk.approveVersion', { n: to.value!.number }), primary: true, action: 'approveDocument', loading: approval.busy.value, run: () => void approval.submit() },
  { label: t('documents.desk.sendBack'), run: sendBack },
]))
const free = computed(() => task.value !== null && !sendingBack.value)
useShortcuts(() => t('documents.document.keys.group'), () => [
  { keys: 'a', label: t('documents.document.keys.approve'), run: () => void approval.submit(), when: free.value },
  { keys: 'r', label: t('documents.document.keys.sendBack'), run: sendBack, when: free.value },
])
const missing = computed(() => (read.error.value as { status?: number } | undefined)?.status === 404)
</script>

<template>
  <Page width="full" data-page="compare" :data-title="data && `${t('documents.compare.title')}: ${data.document.title}`">
    <EmptyState v-if="missing" kind="not-found" page :title="t('documents.document.notFound', { id })" :description="t('documents.document.notFoundText')"><template #action><Button :to="{ name: 'desk' }">{{ t('documents.document.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="t('documents.compare.title')" :back="documentAt(id)" :back-label="data?.document.title ?? id" :actions="actions" />
      <!-- On paper there is no way back that would name it. -->
      <p v-if="data" class="of" aria-hidden="true">{{ data.document.title }}</p>
      <Banner v-if="approval.error.value" variant="danger">{{ approval.error.value }}</Banner>
      <EmptyState v-if="data && data.versions.length === 1" kind="all-clear" :title="t('documents.compare.one')" :description="t('documents.compare.oneText')"><template #action><Button :to="documentAt(id)">{{ t('documents.compare.toDocument') }}</Button></template></EmptyState>
      <WithoutText v-else-if="data && from && to && (before === null || after === null)" :title="data.document.title" :versions="[from, to]">
        <template #default="{ side }"><VersionChoice :side="side" :versions="data.versions" :model-value="side === 'from' ? from : to" :other="side === 'from' ? to : from" @update:model-value="({ number }) => choose(side, number)" /></template>
      </WithoutText>
      <!-- They are read as they are printed: on paper, in the typeface of whoever wrote them. -->
      <Diff
        v-else ref="diff" v-model:seen="seen" page-keys paper :style="{ '--ui-font-diff': face }" :before="before ?? ''" :after="after ?? ''"
        :loading="!data && !read.error.value" :error="read.error.value ? errorText(read.error.value, t) : undefined" @retry="read.retry()"
      >
        <template v-for="(slot, side) in ({ from: 'beforeLabel', to: 'afterLabel' } as const)" :key="side" #[slot]="{ narrow }">
          <VersionChoice v-if="data && from && to" :side="side" :short="narrow" :versions="data.versions" :model-value="side === 'from' ? from : to" :other="side === 'from' ? to : from" @update:model-value="({ number }) => choose(side, number)" />
          <Skeleton v-else shape="rect" :width="narrow ? '6rem' : '16rem'" height="var(--ui-control-h)" />
        </template>
        <template v-if="from && to" #same>{{ t('documents.compare.same', { a: from.number, b: to.number }) }} {{ from.size === to.size ? '' : t('documents.compare.sizes', { a: formatBytes(from.size, locale), b: formatBytes(to.size, locale) }) }} <template v-if="to.note">{{ t('documents.compare.why', { person: to.byName, text: to.note }) }}</template></template>
      </Diff>
      <SendBackDialog v-if="task?.route" v-model="sendingBack" :item="task" :send-back="decisions.sendBack" :quote="quote" />
    </template>
  </Page>
</template>

<style scoped>
@media not print { .of { display: none; } }
</style>
