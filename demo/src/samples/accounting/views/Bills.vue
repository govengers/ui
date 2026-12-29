<script setup lang="ts">
// Paper comes in by mail and scan. The list says what waits and why it matters, the open document
// stands beside what was read from it, and one key approves it and brings the next.
import { computed, nextTick, onMounted, ref, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import JobProgress from '../../../../../ui/blocks/JobProgress/JobProgress.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import { useMarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { offerBillActs } from '../acts/agent'
import { useBillActs } from '../acts/bills'
import { lineOfReceipt, originalOf, type BillChange } from '../commands/bills'
import MonthDue from '../parts/MonthDue.vue'
import DocumentPaper from '../parts/papers/DocumentPaper.vue'
import { pageOf } from '../parts/papers/page'
import PaneForm from '../parts/PaneForm.vue'
import ReadFailed from '../parts/ReadFailed.vue'
import Talk from '../parts/Talk.vue'
import { useWords } from '../parts/words'
import { books } from '../state/books'
import { notesOn } from '../state/derived'
import { lookAt, senderOf } from '../state/documents'
import { reading } from '../state/start'
import AllChecked from './bills/AllChecked.vue'
import BillsHead from './bills/BillsHead.vue'
import CopyDesk from './bills/CopyDesk.vue'
import { questions, typed, useDesk } from './bills/desk'
import DocumentForm from './bills/DocumentForm.vue'
import DocumentPages from './bills/DocumentPages.vue'
import NoBills from './bills/NoBills.vue'
import { queue, running, useUpload } from './bills/upload'

const { t } = useI18n()
const router = useRouter()
const { came, say } = useWords()
const acts = useBillActs()
offerBillActs(typed)
const { again, leaveOut } = useUpload()
const panes = useTemplateRef('panes')
const { at, groups, current, lost, pane, dealWith: onDesk } = useDesk(() => panes.value?.room)

const loading = computed(() => reading.value === 'loading')
const nothing = computed(() => Object.keys(books.bills).length === 0 && Object.keys(books.receipts).length === 0)
/** A link to a document that was checked meanwhile leads to it among all the others. */
onMounted(() => { if (at.id !== '' && books.bills[at.id]?.stage === 'approved') void router.replace({ name: 'bills.all', query: { id: at.id } }) })

const link = useMarkLink()
const form = ref<InstanceType<typeof DocumentForm> | null>(null)
const row = computed(() => current.value?.row)
const bill = computed(() => (current.value?.kind === 'bill' ? current.value.row : undefined))
const original = computed(() => bill.value && originalOf(bill.value))
const notes = computed(() => (bill.value ? notesOn('bills', bill.value.id) : []))
const returned = computed(() => bill.value?.stage === 'returned')
const mode = ref<'check' | 'return'>('check')
watch(() => current.value?.id, () => { mode.value = 'check'; tall.value = false })
/** On a phone the paper is a strip over the fields, or all there is. */
const tall = ref(false)

/** The next document begins at its name. A second Enter or the second half of a double click must not approve what nobody has seen. */
const head = useTemplateRef<ComponentPublicInstance>('head')
const cleared = useTemplateRef<InstanceType<typeof AllChecked>>('cleared')
async function dealWith(act: () => Promise<boolean>): Promise<boolean> {
  const went = await onDesk(act)
  if (went) void nextTick(() => {
    if (head.value) (head.value.$el as HTMLElement).querySelector('h2')?.focus({ preventScroll: true })
    else cleared.value?.focus()
  })
  return went
}
const approve = (change: BillChange): Promise<unknown> => dealWith(() => (current.value!.kind === 'bill' ? acts.approveBill(current.value!.id, change) : acts.matchReceipt(current.value!.id, change)))
const discard = (): Promise<unknown> => dealWith(() => acts.discardBill(current.value!.id))
/** Begun already, or with what stands out about the bill. */
const question = computed({
  get: () => questions[current.value?.id ?? ''] ?? '',
  set: (text) => { if (current.value) questions[current.value.id] = text },
})
function askJonas(): void {
  const look = bill.value && lookAt(bill.value)
  if (question.value === '') question.value = look && look.key !== 'copy' ? say('accounting.bills.returning', look) : ''
  mode.value = 'return'
}
async function giveBack(): Promise<unknown> {
  const { id } = current.value!
  const went = await dealWith(() => acts.returnBill(id, question.value))
  if (went) delete questions[id]
  return went
}

/** What the one main button does with this document. `keyed`: what the keys may do unseen, one after the other: to approve, never to throw away. */
const main = computed((): { label: string; action?: string; keyed?: true; run: () => void } | undefined => {
  if (loading.value || !current.value || mode.value === 'return') return undefined
  // Nobody can compare the fields with a paper that is not there: it says so in its place, with the way to it.
  if (reading.value === 'failed') return undefined
  if (returned.value) return { label: t('accounting.bills.returned.takeBack'), action: 'takeBackBill', run: () => void acts.takeBackBill(current.value!.id) }
  if (original.value) return { label: t('accounting.bills.copy.discard'), action: 'discardBill', run: () => void discard() }
  if (bill.value) return { label: t('accounting.bills.approveNext'), action: 'approveBill', keyed: true, run: () => form.value?.submit() }
  return lineOfReceipt(current.value.id) ? { label: t('accounting.bills.receipt.matchNext'), action: 'matchReceipt', keyed: true, run: () => form.value?.submit() } : undefined
})
/** The other thing one may do with it, beside the main one. */
const other = computed(() => {
  if (!main.value || !bill.value || returned.value) return undefined
  return original.value
    ? { label: t('accounting.bills.copy.another'), action: 'isAnotherBill', run: () => void acts.isAnotherBill(bill.value!.id) }
    : { label: t('accounting.bills.ask'), action: undefined, run: askJonas }
})
useShortcuts(() => t('accounting.bills.keys.group'), () => (main.value?.keyed && (panes.value?.room !== 'narrow' || pane.value === 'main') ? [{ keys: 'mod+enter', label: t('accounting.bills.keys.approve'), inFields: true, run: () => main.value!.run() }] : []))
</script>

<template>
  <Page width="fill" data-page="bills.check">
    <BillsHead view="bills" />
    <div v-if="nothing && !loading && !running" class="alone"><NoBills /></div>
    <div v-else-if="!loading && !running && groups.every(({ items }) => items.length === 0)" class="alone"><AllChecked ref="cleared" /></div>
    <Panes v-else ref="panes" v-model="pane" class="desk" covers="opened" remember="strazze.bills" :list="{ label: t('accounting.bills.list.label'), size: 21, min: 15, max: 28, folds: true }" :main="{ label: current ? senderOf(current, typed[current.id]?.supplier) : t('accounting.bills.title'), of: current?.id, bare: true, min: 26 }">
      <template #list="{ room }">
        <MonthDue of="documents" />
        <ReadFailed />
        <div v-if="running" class="reading">
          <JobProgress :job="running" variant="inline" :title="t('accounting.bills.upload.title', { name: running.name })" :retry="async () => again()" />
          <p>{{ queue.length > 0 ? t('accounting.bills.upload.waiting', { n: queue.length }, queue.length) : t('accounting.bills.upload.demo') }}</p>
          <Button v-if="running.status === 'failed'" size="sm" @click="leaveOut">{{ t(`accounting.bills.upload.${queue.length > 0 ? 'leaveOut' : 'dismiss'}`) }}</Button>
        </div>
        <!-- Beside the list the first one is open; on a phone none is until somebody opens one. -->
        <ItemList :model-value="(room === 'narrow' ? at.id : current?.id) || null" :label="t('accounting.bills.list.label')" :groups="loading ? [] : groups" :loading="loading" :follow="room !== 'narrow'" @update:model-value="at.id = $event ?? ''">
          <template #lead="{ item }"><span class="thumb" :data-slip="item.document.kind === 'receipt' || undefined"><PagePaper :page="pageOf(item.document)" thumb><DocumentPaper :document="item.document" /></PagePaper></span></template>
          <template #text="{ item }"><span v-if="item.look" class="look">{{ item.look }}</span><template v-else>{{ item.text }}</template></template>
        </ItemList>
      </template>
      <template #main="{ room }">
        <PaneHead v-if="loading" :title="t('accounting.bills.title')"><template #title><Skeleton width="12rem" /></template><template #subtitle><Skeleton width="16rem" /></template></PaneHead>
        <PaneHead v-else-if="current && row" ref="head" :title="senderOf(current, typed[current.id]?.supplier)" :subtitle="current.kind === 'bill' && room !== 'narrow' ? `${row.text}, ${came(current.row)}` : row.text">
          <template v-if="bill && !original" #actions><Button variant="ghost" :label="t('accounting.bills.discard')" data-action="discardBill" @click="discard()"><template #icon><Icon name="trash" /></template></Button></template>
        </PaneHead>
        <!-- The fields come first for the keyboard: from the name of a document, Tab leads into them and not through the size of the page. -->
        <div v-if="current && row" class="work" :data-tall="tall || undefined">
          <div class="side">
            <!-- Somebody writes: the paper goes back to its strip, or it would lie over the field. -->
            <div class="content" @focusin="tall = false">
              <Skeleton v-if="loading" :lines="9" />
              <CopyDesk v-else-if="original && bill" :bill="bill" :original="original" />
              <PaneForm v-else-if="mode === 'return'" :title="t('accounting.bills.returning.title')" :submit-label="t('accounting.bills.returning.send')" action="returnBill" :send="giveBack" :about="question" @back="mode = 'check'">
                <Field :label="t('accounting.bills.returning.what')"><Textarea v-model="question" name="question" :rows="4" autofocus /></Field>
              </PaneForm>
              <template v-else>
                <Talk v-if="notes.length > 0" class="talk" :notes="notes" />
                <p v-if="returned" class="with">{{ t('accounting.bills.returned.title') }}</p>
                <DocumentForm v-else ref="form" :key="current.id" :document="current" :link="link" :send="approve" />
              </template>
            </div>
            <PaneFoot v-if="main" class="foot">
              <p v-if="form?.failed" class="failed" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ form.failed }}</p>
              <Button variant="primary" class="main" :data-action="main.action" :loading="form?.busy" :keys="room === 'narrow' || !main.keyed ? undefined : 'mod+enter'" @click="$event.detail < 2 && main.run()">{{ main.label }}</Button>
              <Button v-if="other" :data-action="other.action" @click="other.run()">{{ other.label }}</Button>
            </PaneFoot>
          </div>
          <DocumentPages class="paper" :document="current" :link="link">
            <template v-if="reading !== 'failed'" #tools><Button class="taller" size="sm" variant="ghost" :label="t(`accounting.bills.paper.${tall ? 'shorter' : 'taller'}`)" @click="tall = !tall"><template #icon><Icon :name="tall ? 'chevron-up' : 'chevron-down'" /></template></Button></template>
          </DocumentPages>
        </div>
        <div v-else-if="lost" class="alone"><EmptyState kind="not-found" :title="t('accounting.bills.lost.title')" :description="t('accounting.bills.lost.text')"><template #action><Button @click="at.id = ''">{{ t('accounting.bills.lost.toList') }}</Button></template></EmptyState></div>
        <div v-else class="alone"><AllChecked ref="cleared" /></div>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone { padding-block: var(--ui-space-6); }
/* The pane has no edge of its own, the paper fills it. */
.desk .alone { padding-inline: var(--ui-page-p); }
.reading { display: grid; justify-items: start; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--ui-page-p) var(--ui-space-4); font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.reading p { margin: 0; }
.reading > :first-child { justify-self: stretch; }
.look { color: var(--ui-warning-ink); }
.thumb { display: block; inline-size: 1.875rem; }
.thumb[data-slip] { inline-size: 1.625rem; margin-inline: .125rem; }

.work { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) clamp(24.25rem, 41%, 28rem); }
.paper { order: -1; min-height: 0; }
.taller { display: none; }
.side { container: desk / inline-size; min-width: 0; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.content { flex: 1; padding: var(--ui-space-4) var(--ui-space-5); }
.foot { padding-inline: var(--ui-space-5); }
.failed { flex: 1 0 100%; display: flex; align-items: center; gap: var(--ui-space-1); margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
/* The question to Jonas brings a foot of its own, for the whole width. */
.content:has(> .pane-form) { --_pane-p: var(--ui-space-5); display: flex; flex-direction: column; padding: var(--_pane-p); }
.content:has(> .pane-form) :deep(.ui-pane-foot) { padding-inline: var(--ui-space-5); }
/* No room for both: the paper is a strip that stays while the fields pass under it. */
@container ui-pane (max-width: 47rem) {
  .work { display: flex; flex-direction: column; overflow-y: auto; }
  .paper { flex: none; position: sticky; inset-block-start: 0; z-index: 1; block-size: 36dvh; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  .work[data-tall] .paper { block-size: calc(100% - var(--ui-control-h) - 2 * var(--ui-space-3)); }
  .taller { display: inline-flex; }
  .side { flex: 1 0 auto; overflow: visible; border: 0; }
  .content { padding-inline: var(--ui-page-p); }
  .content :deep(:is(input, button, textarea)) { scroll-margin-block: calc(36dvh + var(--ui-space-8)) calc(var(--ui-control-h) + var(--ui-space-8)); }
  .content:has(> .pane-form) { --_pane-p: var(--ui-page-p); }
  .foot, .content:has(> .pane-form) :deep(.ui-pane-foot) { padding-inline: var(--ui-page-p); }
}
/* The width of a hand, not of a desk. */
@container ui-pane (max-width: 30rem) { .foot .main { flex: 1; } }
.talk { margin-block-end: var(--ui-space-4); }
.with { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
/* On a sheet the whole paper is there, and the fields begin where it ends. */
@media print { .work, .side { overflow: visible; } .paper { position: static; block-size: auto; border: 0; } }
</style>
