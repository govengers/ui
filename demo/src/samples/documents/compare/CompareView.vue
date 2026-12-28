<script setup lang="ts">
// What somebody changed in a document: both versions clause by clause, and the list of the changes
// with what each comes to. Whoever has to decide does so here, and what goes back quotes the change
// that is open.
import { computed, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import type { DiffChange } from '../../../../../ui/blocks/Diff/diff'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import { formatBytes } from '../../../../../ui/format'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader, { type PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { errorText, useSubmit } from '../../../../../ui/submit'
import SendBackDialog from '../desk/SendBackDialog.vue'
import { useDecisions } from '../desk/useDecisions'
import { documentAt } from '../document/address'
import type { Id } from '../model/types'
import type { ShownVersion } from '../world'
import { useSeen } from './seen'
import { useComparison } from './useComparison'
import VersionPair from './VersionPair.vue'
import WithoutText from './WithoutText.vue'

const props = defineProps<{ id: Id }>()
const { t, locale } = useI18n()
const router = useRouter()
const { read, data, from, to, before, after, choose } = useComparison(() => props.id)
const seen = useSeen(() => `${props.id}/${from.value?.number}/${to.value?.number}`)
const diff = useTemplateRef('diff')

const label = ({ number }: ShownVersion): string => t('documents.words.version', { n: number })

// ---- the decision, when it is about the version on the right ----
const task = computed(() => (data.value?.task && to.value?.number === data.value.document.version ? data.value.task : null))
/** Back to where the person came from: the desk opens what waits next. */
function decided(): void {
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
  <Page width="full" data-page="compare">
    <EmptyState v-if="missing" kind="not-found" page :title="t('documents.document.notFound', { id })" :description="t('documents.document.notFoundText')"><template #action><Button :to="{ name: 'desk' }">{{ t('documents.document.toDesk') }}</Button></template></EmptyState>
    <template v-else>
      <PageHeader :title="t('documents.compare.title')" :back="documentAt(id)" :back-label="data?.document.title ?? id" :actions="actions" />
      <Banner v-if="approval.error.value" variant="danger">{{ approval.error.value }}</Banner>
      <EmptyState v-if="data && data.versions.length === 1" kind="all-clear" :title="t('documents.compare.one')" :description="t('documents.compare.oneText')"><template #action><Button :to="documentAt(id)">{{ t('documents.compare.toDocument') }}</Button></template></EmptyState>
      <WithoutText v-else-if="data && from && to && (before === null || after === null)" :title="data.document.title" :versions="[from, to]" :labels="[label(from), label(to)]"><VersionPair :versions="data.versions" :from="from" :to="to" @choose="choose" /></WithoutText>
      <!-- Two texts are read on the ground of a page, not on that of the application. -->
      <Card v-else><Diff
        ref="diff" v-model:seen="seen" page-keys :before="before ?? ''" :after="after ?? ''" :before-label="from && label(from)" :after-label="to && label(to)"
        :loading="!data && !read.error.value" :error="read.error.value ? errorText(read.error.value, t) : undefined" @retry="read.retry()"
      >
        <template v-if="data && from && to" #actions><VersionPair :versions="data.versions" :from="from" :to="to" @choose="choose" /></template>
        <template v-if="from && to" #same>{{ t('documents.compare.same', { a: from.number, b: to.number }) }} {{ from.size === to.size ? '' : t('documents.compare.sizes', { a: formatBytes(from.size, locale), b: formatBytes(to.size, locale) }) }} <template v-if="to.note">{{ t('documents.compare.why', { person: to.byName, text: to.note }) }}</template></template>
      </Diff></Card>
      <SendBackDialog v-if="task?.route" v-model="sendingBack" :item="task" :send-back="decisions.sendBack" :quote="quote" />
    </template>
  </Page>
</template>
