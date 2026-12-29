<script setup lang="ts">
// The head of the three Bills views: to check, to pay, all. A document can be handed in from each of
// them, by the button or by dropping it anywhere.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DropOverlay from '../../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import PageHeader from '../../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../../ui/PageHeader/PageActions.vue'
import Tabs from '../../../../../../ui/Tabs/Tabs.vue'
import { linkTo } from '../../routes'
import { books } from '../../state/books'
import { billRows, toPay } from '../../state/derived'
import { waitingDocuments } from '../../state/documents'
import { reading } from '../../state/start'
import { accept, running, useUpload } from './upload'

const props = defineProps<{ view: 'bills' | 'bills.pay' | 'bills.all'; actions?: readonly PageAction[] }>()
const { t } = useI18n()
const { upload, pick } = useUpload()

const loading = computed(() => reading.value === 'loading')
const counts = computed(() => ({ bills: waitingDocuments.value.length, 'bills.pay': toPay.value.length, 'bills.all': billRows.value.length }))
const words = { bills: 'check', 'bills.pay': 'pay', 'bills.all': 'all' } as const
const tabs = computed(() => (Object.keys(words) as (keyof typeof words)[]).map((value) => ({ value, label: t(`accounting.bills.tabs.${words[value]}`), to: linkTo(value), ...(loading.value ? {} : { count: counts.value[value] }) })))

/** Before the first document the page itself asks for it, with this button (NoBills). */
const asks = computed(() => !loading.value && running.value === undefined && Object.keys(books.bills).length === 0 && Object.keys(books.receipts).length === 0)
const all = computed((): PageAction[] => [...(asks.value ? [] : [{ label: t('accounting.bills.upload.open'), icon: 'upload' as const, action: 'uploadBill', run: pick }]), ...(props.actions ?? [])])
</script>

<template>
  <PageHeader :title="t('accounting.bills.title')" :actions="all">
    <template #tabs>
      <Tabs :model-value="view" :items="tabs" :label="t('accounting.bills.tabs.label')" />
      <DropOverlay :title="t('accounting.bills.upload.drop')" :accept="accept" @files="upload" />
    </template>
  </PageHeader>
</template>
