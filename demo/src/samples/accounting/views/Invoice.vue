<script setup lang="ts">
// One invoice, and beside it the paper the customer gets. A draft is written here and saves itself; once it
// is issued the same page shows what became of it. The place on the paper and the field it comes from light up
// together. On a phone there is one of the two at a time, over the whole screen.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { MenuEntry } from '../../../../../ui/Menu/menu'
import Page from '../../../../../ui/Page/Page.vue'
import PageHeader from '../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../ui/PageHeader/PageActions.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes, { type PaneName } from '../../../../../ui/Panes/Panes.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import { useShortcuts } from '../../../../../ui/shortcuts'
import SplitButton from '../../../../../ui/SplitButton/SplitButton.vue'
import { backTo } from '../../../../../ui/way'
import { offerInvoiceActs } from '../acts/agent'
import { useInvoiceActs } from '../acts/invoices'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { invoiceTotals } from '../rules/posting'
import { invoiceLink } from '../routes'
import { books } from '../state/books'
import { reading } from '../state/start'
import DraftForm from './invoice/DraftForm.vue'
import InvoiceSheet from './invoice/InvoiceSheet.vue'
import IssuedInvoice from './invoice/IssuedInvoice.vue'
import IssueDialog, { type Way } from './invoice/IssueDialog.vue'
import { useDraft } from './invoice/useDraft'
import { useInvoiceDoings } from './invoices/doings'
import InvoiceDialogs from './invoices/InvoiceDialogs.vue'

const { t } = useI18n()
const { money, time } = useWords()
const route = useRoute()
const router = useRouter()
const { discardDraft } = useInvoiceActs()
offerInvoiceActs()

const id = computed(() => String(route.params['id'] ?? ''))
const loading = computed(() => reading.value === 'loading')
const issued = computed(() => { const known = loading.value ? undefined : books.invoices[id.value]; return known && known.no !== '' ? known : undefined })
const unknown = computed(() => id.value !== 'new' && books.invoices[id.value] === undefined && !loading.value)
const draft = useDraft(() => id.value, (made) => void router.replace({ params: { id: made } }))
const shown = computed(() => issued.value ?? draft.row.value)
const total = computed(() => invoiceTotals(shown.value).gross)

// ---- The two panes ----
const panes = useTemplateRef<InstanceType<typeof Panes>>('panes')
const pane = ref<PaneName>('main')
/** One at a time, over the whole screen: a phone. */
const alone = computed(() => panes.value?.room === 'narrow')
/** In rem: as large as the paper can be seen whole, while the lines keep their columns (46). */
const paper = ref(23)
onMounted(() => {
  const room = (panes.value?.$el.clientWidth ?? 0) / 16
  if (room > 0) paper.value = Math.floor(Math.max(Math.min(23, Math.max(20, room - 46.5)), Math.min(room - 57, (window.innerHeight - 220) / 16 / 1.414 + 2.5, 40)))
})
const link = useMarkLink()
const form = useTemplateRef<InstanceType<typeof DraftForm>>('form')
/** A place on the paper was pressed: to the field it comes from, over in the other pane if need be. */
async function toField(mark: string): Promise<void> {
  if (issued.value) return
  pane.value = 'main'
  await nextTick()
  if (!link.follow(mark)) form.value?.focus(mark)
  // The pane comes back where it had been scrolled to, with the field behind its head.
  if (alone.value) requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: 'center' }))
}
watch(id, () => { pane.value = 'main' })

// ---- A draft becomes an invoice ----
const issue = useTemplateRef<InstanceType<typeof IssueDialog>>('issue')
const ways = computed((): MenuEntry[] => (['another', 'keep'] as const).map((way) => ({
  label: t(`accounting.invoice.issue.${way}`), hint: t(`accounting.invoice.issue.${way}Hint`), icon: way === 'another' ? 'plus' : 'file-text', action: 'issueInvoice', run: () => void ask(way),
})))
async function ask(way: Way): Promise<void> {
  if (!(await form.value?.check())) return
  draft.save()
  issue.value?.show(draft.row.value, way)
}
async function done(number: string, way: Way): Promise<void> {
  await router.replace(way === 'another' ? { params: { id: 'new' } } : invoiceLink(number)!)
  if (way !== 'another') return
  await nextTick()
  form.value?.focus('customer')
}
/** A blank page nobody wrote on is simply left. */
const isBlank = computed(() => draft.row.value.id === 'new' && draft.row.value.customer === '' && draft.lines.value.length === 0)
async function discard(): Promise<void> {
  const { id: made } = draft.row.value
  draft.drop()
  if (made !== 'new' && !(await discardDraft(made))) return
  await router.push(back.value)
}
const back = computed(() => backTo('strazze.invoices', '/invoices'))
const print = (): void => window.print()
useShortcuts(() => t('accounting.invoice.title'), () => (issued.value || unknown.value || loading.value ? [] : [{ keys: 'mod+enter', label: t('accounting.invoice.issue.send'), run: () => void ask('send'), inFields: true }]))

const { actions: doings } = useInvoiceDoings(() => issued.value)
/** An issued one has its number in the address: nothing to wait for. */
const title = computed(() => (id.value === 'new' || id.value.startsWith('draft') ? t('accounting.invoice.title') : id.value))
const actions = computed((): PageAction[] => (loading.value || unknown.value ? [] : issued.value ? doings.value : []))
const status = computed(() => (issued.value ? '' : draft.savedAt.value ? t('accounting.invoice.saved', { time: time(draft.savedAt.value) }) : t('accounting.state.invoice.draft')))
</script>

<template>
  <Page width="fill" data-page="invoices.detail" class="invoice-page">
    <PageHeader :title="title" :back="back" :back-label="t('accounting.title.invoices')" :actions="actions" :sticky="false">
      <template #status>
        <span v-if="!issued && !loading && !unknown" class="saved" :data-failed="draft.failed.value !== '' || undefined" role="status">{{ draft.failed.value ? t('accounting.invoice.notSaved', { why: draft.failed.value }) : status }}</span>
      </template>
      <template v-if="!issued && !unknown && !loading" #actions>
        <Button v-if="!isBlank" data-action="discardDraft" @click="discard"><template #icon><Icon name="trash" /></template>{{ t('accounting.invoice.discard') }}</Button>
        <SplitButton :items="ways" :menu-label="t('accounting.invoice.issue.other')" keys="mod+enter" data-action="issueInvoice" @click="ask('send')">{{ t('accounting.invoice.issue.send') }}</SplitButton>
      </template>
    </PageHeader>
    <ReadFailed />

    <EmptyState v-if="unknown" kind="not-found" page :title="t('accounting.invoice.unknown')" :description="t('accounting.invoice.unknownText', { id })">
      <template #action><Button :to="back">{{ t('accounting.invoice.toList') }}</Button></template>
    </EmptyState>
    <Panes
      v-else ref="panes" v-model="pane" covers="always" remember="strazze.invoice"
      :main="{ label: t('accounting.invoice.panes.form'), min: 46, of: issued?.id ?? 'draft' }" :side="{ label: t('accounting.invoice.panes.paper'), size: paper, min: 20, max: 52, bare: true, folds: true }"
    >
      <template #main>
        <PaneHead v-if="alone" :title="title" :subtitle="status" :level="1">
          <template #lead><Button variant="ghost" class="back" :label="t('accounting.title.invoices')" :to="back"><template #icon><Icon name="arrow-left" /></template></Button></template>
          <template v-if="!issued && !loading && !isBlank" #actions><Button variant="ghost" :label="t('accounting.invoice.discard')" data-action="discardDraft" @click="discard"><template #icon><Icon name="trash" /></template></Button></template>
        </PaneHead>
        <IssuedInvoice v-if="issued" :invoice="issued" :actions="alone ? doings : []" :narrow="alone" />
        <DraftForm v-else ref="form" v-model:lines="draft.lines.value" :invoice="draft.row.value" :link="link" :loading="loading" @change="draft.change" />
        <PaneFoot v-if="alone && !issued && !loading" class="foot">
          <p class="sum"><span>{{ t('accounting.invoice.total') }}</span><strong>{{ money(total) }}</strong></p>
          <SplitButton :items="ways" :menu-label="t('accounting.invoice.issue.other')" data-action="issueInvoice" @click="ask('send')">{{ t('accounting.invoice.issue.send') }}</SplitButton>
        </PaneFoot>
      </template>
      <template #side="{ room }">
        <PaneHead v-if="room !== 'wide'" :title="t('accounting.invoice.panes.paper')" />
        <InvoiceSheet :invoice="shown" :link="link" :loading="loading" @mark="toField" @print="print" />
      </template>
    </Panes>
    <IssueDialog ref="issue" @issued="done" />
    <InvoiceDialogs ref="dialogs" />
  </Page>
</template>

<style scoped>
.saved { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.saved[data-failed] { color: var(--ui-danger); }
.back { margin-inline-start: calc((var(--ui-icon-md) - var(--ui-control-h)) / 2); }
.foot { justify-content: space-between; }
.sum { display: grid; margin: 0; line-height: var(--ui-leading-tight); }
.sum > span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.sum > strong { font-family: var(--ui-font-figures); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); }
</style>
<style>
/* Printed is the paper and nothing else, one sheet per page. */
@page strazze-invoice { size: A4; margin: 0; }
@media print {
  .invoice-page { page: strazze-invoice; }
  body:has(.invoice-page) :is(.ui-app-shell__top, .ui-app-shell__tabs, .ui-app-shell__nav, .ui-page-header, .ui-banner, .ui-toasts, .ui-pane-rule, .ui-pane[data-pane="main"], .ui-pane-head) { display: none !important; }
  body:has(.invoice-page) :is(#app, .ui-app-shell, .ui-app-shell__main, main, .ui-page, .ui-panes, .ui-pane, .ui-pane__inner) { display: block !important; position: static !important; block-size: auto !important; min-block-size: 0 !important; inline-size: auto !important; max-inline-size: none !important; margin: 0 !important; padding: 0 !important; border: 0 !important; overflow: visible !important; translate: none !important; visibility: visible !important; opacity: 1 !important; background: none !important; }
}
</style>
