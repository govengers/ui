<script setup lang="ts">
// The drawer around an entry: its name, the amount, from when it is and who posted it. A page gives the
// ids of its list for the steps, and the list itself where the entry may stand beside it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DetailDrawer from '../../../../../ui/blocks/DetailDrawer/DetailDrawer.vue'
import { sum } from '../rules/money'
import type { Entry } from '../rules/types'
import { books } from '../state/books'
import { useEntries } from './entries'
import EntryDetail from './EntryDetail.vue'
import { useWords } from './words'

defineProps<{ ids: readonly string[] }>()
/** The id of the open entry; empty is closed. */
const id = defineModel<string>({ required: true })
const slots = defineSlots<{ list?: () => unknown }>()
const { t } = useI18n()
const { title, source } = useEntries()
const { money, date, person } = useWords()

const entry = computed((): Entry | undefined => books.entries[id.value])
const figures = (item: Entry) => [{
  label: source(item), value: sum(item.postings.map(({ amount }) => Math.max(amount, 0))), format: money, still: true,
  note: item.total ? t('accounting.entry.taken', { date: date(item.date) }) : t('accounting.entry.by', { date: date(item.date), person: person(item.by ?? 'jonas') }),
}]
</script>

<template>
  <DetailDrawer :model-value="id || null" :ids="ids.length > 1 ? ids : undefined" :item="entry" :title="title" :figures="figures" :gone="t('accounting.entry.none')" @update:model-value="id = String($event ?? '')">
    <template v-if="slots.list" #list><slot name="list" /></template>
    <template #default="{ item }"><EntryDetail v-if="item" :entry="item" @open="id = $event" /></template>
  </DetailDrawer>
</template>
