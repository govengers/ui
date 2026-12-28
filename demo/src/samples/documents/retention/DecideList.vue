<script setup lang="ts">
// Whatever may go, by kind, the kinds with the fewest first: there no document is like the other, and
// twelve bank statements are looked through in one go. A tick takes one out of the rest: longer, on
// hold. Without a tick the Button at the foot is about all of them.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ActionBar from '../../../../../ui/ActionBar/ActionBar.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import Table, { type TableColumn, type TableKey } from '../../../../../ui/Table/Table.vue'
import { useWords } from '../words'
import type { RetentionData, ShownDocument } from '../world'
import type { Act } from './useKeeping'

const props = defineProps<{ data: RetentionData; loading?: boolean; error?: string | undefined; menuOf: (document: ShownDocument) => MenuItem[] }>()
const emit = defineEmits<{ keep: [act: Act, documents: ShownDocument[]]; destroy: [documents: ShownDocument[]]; retry: [] }>()
/** The one beside the list. */
const open = defineModel<TableKey | null>('open', { required: true })
const selected = defineModel<TableKey[]>('selected', { required: true })
const { t } = useI18n()
const words = useWords()

const columns = computed((): TableColumn[] => {
  const label = (key: string): string => t(`documents.retention.column.${key}`)
  return [
    { key: 'title', label: label('document'), wrap: true },
    { key: 'from', label: label('from'), width: '9rem', from: 42 },
    { key: 'date', label: label('date'), figures: true, width: '8rem' },
    { key: 'amount', label: label('amount'), align: 'end', width: '8rem', from: 42 },
  ]
})
const groups = computed(() => [...new Set(props.data.decide.map(({ retention }) => retention!))].map((key) => {
  const years = props.data.groups.find(({ id }) => id === key)?.years ?? 0
  return { key, label: t(`documents.retention.class.${key}`), years: t('documents.retention.keptFor', { years: t('documents.retention.years', { n: years }, years) }) }
}))
const yearsOf = (key: TableKey): string => groups.value.find((group) => group.key === key)?.years ?? ''
/** On a phone the kinds come first, and one opens what one wants to look through. */
const folded = ref<TableKey[]>([])
if (window.matchMedia?.('(max-width: 40rem)').matches) watch(() => props.data.decide.length > 0, (there) => { if (there) folded.value = groups.value.map(({ key }) => key) }, { immediate: true })
const chosen = (keys: readonly TableKey[]): ShownDocument[] => props.data.decide.filter(({ id }) => keys.includes(id))
</script>

<template>
  <Table
    v-model:selected="selected" v-model:folded="folded" :current="open ?? undefined" :columns="columns" :rows="data.decide" row-key="id" :caption="t('documents.retention.tabs.decide')"
    selectable one-stop group-by="retention" :groups="groups" :loading="loading" :loading-rows="12" :error="error"
    @update:current="open = $event ?? null" @row-click="open = $event.id" @retry="emit('retry')"
  >
    <template #group="{ group }">{{ group.label }}<span class="years">{{ yearsOf(group.key) }}</span></template>
    <template #cell-date="{ row }">{{ row.date && words.day(row.date) }}</template>
    <template #cell-amount="{ row }">{{ row.amount === null ? '' : words.money(row.amount) }}</template>
    <template #actions="{ row }"><Menu :items="menuOf(row)" /></template>
    <template #bulk="{ selected: keys }">
      <Button size="sm" data-action="extendRetention" @click="emit('keep', 'longer', chosen(keys))">{{ t('documents.retention.keepLonger') }}</Button>
      <Button size="sm" data-action="placeHold" @click="emit('keep', 'hold', chosen(keys))">{{ t('documents.retention.placeHold') }}</Button>
      <Button size="sm" variant="danger-quiet" data-action="destroyDocuments" @click="emit('destroy', chosen(keys))">{{ t('documents.retention.destroyMany', { n: keys.length }) }}</Button>
    </template>
  </Table>
  <ActionBar v-if="data.decide.length > 0 && selected.length === 0">
    <template #lead>{{ t('documents.retention.advice') }}</template>
    <Button variant="danger-quiet" data-action="destroyDocuments" @click="emit('destroy', data.decide)">{{ t('documents.retention.destroyMany', { n: data.decide.length }) }}</Button>
  </ActionBar>
</template>

<style scoped>
.years { margin-inline-start: var(--ui-space-2); color: var(--ui-ink-2); font-weight: 400; font-size: var(--ui-text-sm); }
</style>
