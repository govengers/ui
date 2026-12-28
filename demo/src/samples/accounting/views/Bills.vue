<script setup lang="ts">
// Paper comes in by mail and scan. The list says what waits and why it matters, the open document
// stands beside what was read from it, and one key approves it and brings the next.
import { computed, onMounted, ref, watch } from 'vue'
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
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Page from '../../../../../ui/Page/Page.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import Panes from '../../../../../ui/Panes/Panes.vue'
import type { PaneName } from '../../../../../ui/Panes/panes'
import { useShortcuts } from '../../../../../ui/shortcuts'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useBillActs } from '../acts/bills'
import { lineOfReceipt, originalOf, type BillChange } from '../commands/bills'
import DocumentPaper from '../parts/papers/DocumentPaper.vue'
import { pageOf } from '../parts/papers/page'
import ReadFailed from '../parts/ReadFailed.vue'
import { useWords } from '../parts/words'
import { books } from '../state/books'
import { notesOn } from '../state/derived'
import { lookAt, senderOf } from '../state/documents'
import { reading } from '../state/start'
import AllChecked from './bills/AllChecked.vue'
import BillsHead from './bills/BillsHead.vue'
import CopyDesk from './bills/CopyDesk.vue'
import { useDesk } from './bills/desk'
import DocumentForm from './bills/DocumentForm.vue'
import DocumentPages from './bills/DocumentPages.vue'
import MonthDue from './bills/MonthDue.vue'
import { running } from './bills/upload'
import PaneForm from './bank/PaneForm.vue'

const { t } = useI18n()
const router = useRouter()
const { about, date, time, say } = useWords()
const acts = useBillActs()
const { at, groups, current, dealWith } = useDesk()

const loading = computed(() => reading.value === 'loading')
const nothing = computed(() => Object.keys(books.bills).length === 0 && Object.keys(books.receipts).length === 0)
/** A link to a document that was checked meanwhile leads to it among all the others. */
onMounted(() => { if (at.id !== '' && books.bills[at.id]?.stage === 'approved') void router.replace({ name: 'bills.all', query: { id: at.id } }) })

const pane = ref<PaneName>(at.id === '' ? 'list' : 'main')
const link = useMarkLink()
const form = ref<InstanceType<typeof DocumentForm> | null>(null)
const row = computed(() => current.value?.row)
const bill = computed(() => (current.value?.kind === 'bill' ? current.value.row : undefined))
const original = computed(() => bill.value && originalOf(bill.value))
const returned = computed(() => (bill.value?.stage === 'returned' ? notesOn('bills', bill.value.id).at(-1) : undefined))
const mode = ref<'check' | 'return'>('check')
watch(() => current.value?.id, () => { mode.value = 'check'; tall.value = false })
/** On a phone the paper is a strip over the fields, or all there is. */
const tall = ref(false)

const came = (id: string): string => {
  const { reading: how, date: day } = books.bills[id] ?? {}
  return t(`accounting.bills.came.${how?.from ?? 'none'}`, { date: date(how?.arrived ?? day ?? row.value!.date) })
}

const approve = (change: BillChange): Promise<unknown> => dealWith(() => (current.value!.kind === 'bill' ? acts.approveBill(current.value!.id, change) : acts.placeReceipt(current.value!.id, change)))
const discard = (): void => { void dealWith(() => acts.discardBill(current.value!.id)) }
const question = ref('')
function askJonas(): void {
  const look = bill.value && lookAt(bill.value)
  question.value = look && look.key !== 'copy' ? say('accounting.bills.returning', look) : ''
  mode.value = 'return'
}
const giveBack = (): Promise<unknown> => dealWith(() => acts.returnBill(current.value!.id, question.value))

/** What the one main button does with this document. */
const main = computed(() => {
  if (loading.value || !current.value || mode.value === 'return') return undefined
  if (returned.value) return { label: t('accounting.bills.returned.takeBack'), action: 'takeBackBill', run: () => void acts.takeBackBill(current.value!.id) }
  if (original.value) return { label: t('accounting.bills.copy.discard'), action: 'discardBill', run: discard }
  if (bill.value) return { label: t('accounting.bills.approveNext'), action: 'approveBill', run: () => form.value?.submit() }
  return lineOfReceipt(current.value.id) ? { label: t('accounting.bills.receipt.placeNext'), action: 'placeReceipt', run: () => form.value?.submit() } : undefined
})
const more = computed((): MenuItem[] => {
  if (!bill.value || returned.value || mode.value === 'return') return []
  if (original.value) return [{ label: t('accounting.bills.copy.another'), action: 'isAnotherBill', run: () => void acts.isAnotherBill(bill.value!.id) }]
  return [{ label: t('accounting.bills.back'), icon: 'reply', run: askJonas }, { label: t('accounting.bills.discard'), icon: 'trash-2', danger: true, action: 'discardBill', run: discard }]
})
useShortcuts(() => t('accounting.bills.keys.group'), () => (main.value ? [{ keys: 'mod+enter', label: t('accounting.bills.keys.approve'), inFields: true, run: () => main.value?.run() }] : []))
</script>

<template>
  <Page width="fill" data-page="bills.check">
    <BillsHead ref="head" view="bills" />
    <div v-if="nothing && !loading && !running" class="alone">
      <EmptyState kind="first-use" :title="t('accounting.bills.none.title')" :description="t('accounting.bills.none.text')"><template #action><Button variant="primary" @click="($refs.head as InstanceType<typeof BillsHead>).open()">{{ t('accounting.bills.upload.open') }}</Button></template></EmptyState>
    </div>
    <div v-else-if="!loading && !running && groups.every(({ items }) => items.length === 0)" class="alone"><AllChecked /></div>
    <Panes v-else v-model="pane" class="desk" remember="strazze.bills" :list="{ label: t('accounting.bills.list.label'), size: 20, min: 15, max: 28, folds: true }" :main="{ label: current ? senderOf(current) : t('accounting.bills.title'), of: current?.id, bare: true, min: 26 }">
      <template #list>
        <MonthDue />
        <ReadFailed />
        <div v-if="running" class="reading">
          <JobProgress :job="running" variant="inline" :title="t('accounting.bills.upload.title', { name: running.name })" />
          <p>{{ t('accounting.bills.upload.demo') }}</p>
          <Button v-if="running.status === 'failed'" size="sm" @click="running = undefined">{{ t('accounting.bills.upload.dismiss') }}</Button>
        </div>
        <ItemList :model-value="current?.id ?? null" :label="t('accounting.bills.list.label')" :groups="loading ? [] : groups" :loading="loading" @update:model-value="at.id = $event ?? ''" @open="pane = 'main'">
          <template #lead="{ item }"><span class="thumb" :data-slip="item.document.kind === 'receipt' || undefined"><PagePaper :page="pageOf(item.document)" thumb><DocumentPaper :document="item.document" /></PagePaper></span></template>
          <template #text="{ item }"><span v-if="item.look" class="look">{{ item.look }}</span><template v-else>{{ item.text }}</template></template>
        </ItemList>
      </template>
      <template #main="{ room }">
        <PaneHead v-if="current && row" :title="senderOf(current)" :subtitle="current.kind === 'bill' ? `${about(row)}, ${came(current.id)}` : about(row)" />
        <div v-if="loading" class="work"><div class="paper"><Skeleton shape="rect" height="100%" /></div><div class="side"><Skeleton :lines="8" /></div></div>
        <div v-else-if="current && row" class="work" :data-tall="tall || undefined">
          <DocumentPages class="paper" :document="current" :link="link">
            <template #tools><Button class="taller" size="sm" variant="ghost" :label="t(`accounting.bills.paper.${tall ? 'shorter' : 'taller'}`)" @click="tall = !tall"><template #icon><Icon :name="tall ? 'chevron-up' : 'chevron-down'" /></template></Button></template>
          </DocumentPages>
          <div class="side">
            <div class="content">
              <CopyDesk v-if="original && bill" :bill="bill" :original="original" :came="came(original.id)" />
              <PaneForm v-else-if="mode === 'return'" :title="t('accounting.bills.returning.title')" :submit-label="t('accounting.bills.returning.send')" action="returnBill" :send="giveBack" @back="mode = 'check'">
                <Field :label="t('accounting.bills.returning.what')"><Textarea v-model="question" name="question" :rows="4" autofocus /></Field>
              </PaneForm>
              <template v-else>
                <div v-if="returned" class="with"><p>{{ t('accounting.bills.returned.title', { time: time(returned.at) }) }}</p><blockquote>{{ returned.text }}</blockquote></div>
                <DocumentForm v-else ref="form" :key="current.id" :document="current" :link="link" :send="approve" />
              </template>
            </div>
            <footer v-if="main" class="foot">
              <Button variant="primary" class="main" :data-action="main.action" :keys="room === 'narrow' ? undefined : 'mod+enter'" @click="main.run()">{{ main.label }}</Button>
              <Menu v-if="room === 'narrow' && more.length > 1" :items="more" :label="t('accounting.bills.more')" />
              <template v-else>
                <template v-for="item in more" :key="item.label">
                  <Button v-if="item.danger" class="discard" variant="ghost" :label="item.label" :data-action="item.action" @click="item.run?.()"><template #icon><Icon :name="item.icon!" /></template></Button>
                  <Button v-else :data-action="item.action" @click="item.run?.()">{{ item.label }}</Button>
                </template>
              </template>
            </footer>
          </div>
        </div>
        <div v-else class="alone"><AllChecked /></div>
      </template>
    </Panes>
  </Page>
</template>

<style scoped>
.alone { padding-block: var(--ui-space-6); }
.reading { display: grid; justify-items: start; gap: var(--ui-space-2); padding-block-end: var(--ui-space-4); font-size: var(--ui-text-sm); color: var(--ui-ink-2); }
.reading p { margin: 0; }
.reading > :first-child { justify-self: stretch; }
.look { color: var(--ui-warning-ink); }
.thumb { display: block; inline-size: 1.875rem; }
.thumb[data-slip] { inline-size: 1.625rem; margin-inline: .125rem; }

.work { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(23rem, 27rem); }
.paper { min-height: 0; }
.taller { display: none; }
.side { container: desk / inline-size; min-width: 0; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.content { flex: 1; padding: var(--ui-space-4) var(--ui-space-5); }
.foot { position: sticky; inset-block-end: 0; display: flex; flex-wrap: wrap; gap: var(--ui-space-2); padding: var(--ui-space-3) var(--ui-space-5); border-block-start: var(--ui-border-width) solid var(--ui-divider); background: var(--_pane, var(--ui-surface)); }
.discard { margin-inline-start: auto; }
/* No room for both: the paper is a strip that stays while the fields pass under it. */
@container ui-pane (max-width: 47rem) {
  .work { display: block; overflow-y: auto; }
  .paper { position: sticky; inset-block-start: 0; z-index: 1; block-size: 36dvh; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
  .work[data-tall] .paper { block-size: calc(100% - var(--ui-control-h) - 2 * var(--ui-space-3)); }
  .taller { display: inline-flex; }
  .side { overflow: visible; border: 0; }
  .content { padding-inline: var(--ui-page-p); }
  .content :deep(:is(input, button, textarea)) { scroll-margin-block: calc(36dvh + var(--ui-space-8)) calc(var(--ui-control-h) + var(--ui-space-8)); }
  .foot { padding-inline: var(--ui-page-p); }
  .foot .main { flex: 1; }
}
.with { display: grid; gap: var(--ui-space-2); }
.with p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.with blockquote { margin: 0; }
</style>
