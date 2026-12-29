<script setup lang="ts">
// The drawer around an entry: its name, the amount, from when it is and who posted it. A page gives the
// ids of its list for the steps, and the list itself where the entry may stand beside it.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { isOfTax } from '../rules/ledger'
import { sum } from '../rules/money'
import { amountOfEntry } from '../rules/posting'
import type { Entry } from '../rules/types'
import { books } from '../state/books'
import { reading } from '../state/start'
import { useEntries } from './entries'
import EntryDetail from './EntryDetail.vue'
import ReadFailed from './ReadFailed.vue'
import { useWords } from './words'

defineProps<{ ids: readonly string[] }>()
/** The id of the open entry; empty is closed. */
const id = defineModel<string>({ required: true })
const slots = defineSlots<{ list?: () => unknown }>()
const { t } = useI18n()
const { title, source } = useEntries()
const { money, date, person } = useWords()
const drawer = useTemplateRef<{ beside: boolean }>('drawer')

/** While the books are read there is nothing to show of them yet: it opens when they are there. */
const entry = computed((): Entry | undefined => (reading.value === 'loading' ? undefined : books.entries[id.value]))
const figures = (item: Entry) => [{
  // Beside a sheet of net amounts the one on the paper is another figure.
  label: sum(item.postings.filter(({ no }) => isOfTax(no)).map(({ amount }) => amount)) === 0 ? source(item) : t('accounting.entry.withTax', { source: source(item) }), value: amountOfEntry(item), format: money, still: true,
  note: item.total ? t('accounting.entry.taken', { date: date(item.date) }) : t('accounting.entry.by', { date: date(item.date), person: person(item.by ?? 'jonas') }),
}]
</script>

<template>
  <DetailDrawer ref="drawer" :model-value="entry ? id : null" :ids="ids.length > 1 ? ids : undefined" :item="entry" :title="title" :figures="figures" @update:model-value="id = String($event ?? '')">
    <template v-if="slots.list" #list><slot name="list" /></template>
    <template #default="{ item }"><ReadFailed v-if="!drawer?.beside" live="off" /><EntryDetail v-if="item" :entry="item" @open="id = $event" /></template>
  </DetailDrawer>
</template>
