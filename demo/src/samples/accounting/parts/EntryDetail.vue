<script setup lang="ts">
// One entry in a drawer: who posted it, the accounts in debit and credit, what was asked about it, what
// stood there before, and the paper it was made from. It offers the one way to correct it that there
// is: change it while the month is open, reverse it afterwards, or go to the invoice or the bank line
// that decides it.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import Disclosure from '../../../../../ui/Disclosure/Disclosure.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PagePaper from '../../../../../ui/blocks/PageViewer/PagePaper.vue'
import { askedBy, useEntryActs } from '../acts/entries'
import { reversalOf } from '../commands/entries'
import type { Entry } from '../rules/types'
import { taxMonthOf } from '../rules/vat'
import { books, isSent } from '../state/books'
import { documentOf } from '../state/documents'
import { correctionOf } from './corrections'
import { documentLink } from './entries'
import EntryForm from './EntryForm.vue'
import EntryTable from './EntryTable.vue'
import InvoicePaper from './InvoicePaper.vue'
import Notes from './Notes.vue'
import DocumentPaper from './papers/DocumentPaper.vue'
import { pageOf } from './papers/page'
import { useWords } from './words'

const props = defineProps<{ entry: Entry }>()
const emit = defineEmits<{ open: [id: string] }>()
const { t } = useI18n()
const { date, time, month, person } = useWords()
const { say } = useEntryActs()

/** What stood there before, the last one first; each one stood until the one after it was written. */
const earlier = computed(() => (props.entry.before ?? []).map((old, nth, all) => ({ ...old, until: all[nth + 1]?.at ?? props.entry.at ?? '' })).reverse())
const filed = computed(() => isSent(props.entry))
const reversal = computed(() => reversalOf(props.entry.id))
/** The one this entry takes back or replaces. */
const origin = computed(() => (props.entry.source === 'correction' ? books.entries[props.entry.of] : undefined))
const asks = computed(() => askedBy(props.entry.id))
/** Why it is not corrected here, or how it is. */
const way = computed((): 'change' | 'reverse' | 'invoice' | 'line' | 'total' | 'none' => {
  const { total, source, reverses } = props.entry
  if (total) return 'total'
  if (reversal.value || reverses) return 'none'
  if (source === 'invoice') return 'invoice'
  if (filed.value) return 'reverse'
  return source === 'line' || source === 'cash' ? 'line' : 'change'
})
const link = computed(() => documentLink(props.entry))
const invoice = computed(() => (props.entry.source === 'invoice' ? books.invoices[props.entry.of] : undefined))
/** The bill, or the slip somebody paid at the counter. */
const paper = computed(() => (props.entry.source === 'bill' || props.entry.source === 'receipt' ? documentOf(props.entry.of) : undefined))

/** The one that was begun stands open again. */
const correcting = ref(correctionOf(props.entry) !== undefined)
watch(() => props.entry.id, () => { correcting.value = correctionOf(props.entry) !== undefined })
const notes = useTemplateRef('notes')
const correct = useTemplateRef<InstanceType<typeof Button>>('correct')
const detail = useTemplateRef<HTMLElement>('detail')
/** Back to the button that opened the form, or to the entry where there is nothing more to correct. */
async function stop(): Promise<void> {
  correcting.value = false
  await nextTick()
  ;(correct.value?.$el ?? detail.value)?.focus()
}
</script>

<template>
  <div ref="detail" class="entry-detail" tabindex="-1">
    <p v-if="reversal" class="stands"><Icon name="undo-2" size="sm" /><span>{{ t('accounting.entry.reversed', { date: date(reversal.date) }) }} <button type="button" class="link" @click="emit('open', reversal.id)">{{ t('accounting.entry.show') }}</button></span></p>
    <p v-else-if="origin" class="stands"><Icon name="undo-2" size="sm" /><span>{{ t(entry.reverses ? 'accounting.entry.reverses' : 'accounting.entry.corrects', { date: date(origin.date) }) }} <button type="button" class="link" @click="emit('open', origin.id)">{{ t('accounting.entry.show') }}</button></span></p>
    <p v-else-if="way === 'reverse'" class="stands"><Icon name="lock" size="sm" /><span>{{ t('accounting.entry.isFiled', { month: month(taxMonthOf(entry)) }) }}</span></p>

    <Notes ref="notes" :key="entry.id" :on="{ table: 'entries', id: entry.id }" :send="(to, text) => say(entry, to, text)" />

    <EntryForm v-if="correcting" :key="entry.id" :entry="entry" :reversing="way === 'reverse'" @done="stop()" @back="stop()" />
    <template v-else>
      <EntryTable :postings="entry.postings" :date="entry.date" :title="t('accounting.entry.title')" />
      <p v-if="way === 'invoice' || way === 'line' || way === 'total'" class="way">
        {{ t(`accounting.entry.${way}`) }}
        <RouterLink v-if="link && way !== 'total'" :to="link">{{ t(way === 'invoice' ? 'accounting.entry.toInvoice' : 'accounting.entry.toLine') }}</RouterLink>
      </p>
      <div class="buttons">
        <Button v-if="way === 'change' || way === 'reverse'" ref="correct" :variant="asks ? 'primary' : 'secondary'" @click="correcting = true">{{ t(way === 'reverse' ? 'accounting.entry.reverse' : asks ? 'accounting.entry.split' : 'accounting.entry.change') }}</Button>
        <Button v-if="!entry.total && !notes?.writing" :variant="way === 'change' || way === 'reverse' ? 'ghost' : 'secondary'" @click="notes?.write()">{{ asks ? t('accounting.entry.notes.reply', { person: person(asks) }) : t('accounting.entry.notes.open') }}</Button>
      </div>
    </template>

    <Disclosure v-for="old in earlier" :key="old.at" quiet :label="t('accounting.entry.before', { date: date(old.until), time: time(old.until) })">
      <EntryTable :postings="old.postings" :title="`${date(old.at)}, ${person(old.by)}`" />
    </Disclosure>

    <!-- A slip has no page of its own: here is where it is seen. -->
    <component :is="link ? RouterLink : 'div'" v-if="invoice || paper" class="paper" :to="link" :aria-label="link && t(invoice ? 'accounting.entry.toInvoice' : 'accounting.entry.toBill')">
      <PagePaper :thumb="link !== undefined" :page="paper && pageOf(paper)"><InvoicePaper v-if="invoice" :invoice="invoice" /><DocumentPaper v-else-if="paper" :document="paper" /></PagePaper>
    </component>
  </div>
</template>

<style scoped>
.entry-detail { display: grid; gap: var(--ui-space-6); }
.entry-detail:focus { outline: none; }
.stands { display: flex; align-items: flex-start; gap: var(--ui-space-2); }
.stands > :first-child { flex: none; margin-block-start: 0.2em; }
.stands, .way { margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.link { all: unset; cursor: pointer; color: var(--ui-link); text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
/* What leads on from here needs the reach of a finger, and leaves the lines of the sentence where they are. */
@media (pointer: coarse) { .link, .way > a { display: inline-flex; align-items: center; min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); } }
.paper { display: block; width: 12rem; outline-offset: 0.1875rem; box-shadow: var(--ui-shadow-sm); }
/* One that leads to nothing larger is to be read here. */
div.paper { width: min(100%, 18rem); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.buttons:empty { display: none; }
</style>
