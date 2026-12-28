<script setup lang="ts">
// The head of the three Bills views: to check, to pay, all. A document can be handed in from each of
// them, by the button or by dropping it anywhere.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DropOverlay from '../../../../../../ui/blocks/FileUpload/DropOverlay.vue'
import PageHeader from '../../../../../../ui/PageHeader/PageHeader.vue'
import type { PageAction } from '../../../../../../ui/PageHeader/PageActions.vue'
import Tabs from '../../../../../../ui/Tabs/Tabs.vue'
import { linkTo, type ViewName } from '../../routes'
import { billRows, toPay } from '../../state/derived'
import { waitingDocuments } from '../../state/documents'
import { reading } from '../../state/start'
import { accept, useUpload } from './upload'

const props = defineProps<{ view: 'bills' | 'bills.pay' | 'bills.all'; actions?: readonly PageAction[] }>()
const { t } = useI18n()
const { upload } = useUpload()

const loading = computed(() => reading.value === 'loading')
const counts = computed(() => ({ bills: waitingDocuments.value.length, 'bills.pay': toPay.value.length, 'bills.all': billRows.value.length }))
const words = { bills: 'check', 'bills.pay': 'pay', 'bills.all': 'all' } as const
const tabs = computed(() => (Object.keys(words) as (keyof typeof words)[]).flatMap((value) => {
  const to = linkTo(value as ViewName)
  return to ? [{ value, label: t(`accounting.bills.tabs.${words[value]}`), to, ...(loading.value ? {} : { count: counts.value[value] }) }] : []
}))

const picker = ref<HTMLInputElement | null>(null)
const open = (): void => picker.value?.click()
defineExpose({ open })
function onPicked(event: Event): void {
  const field = event.target as HTMLInputElement
  upload([...(field.files ?? [])])
  // The same file can be chosen again.
  field.value = ''
}
const all = computed((): PageAction[] => [{ label: t('accounting.bills.upload.open'), icon: 'upload', action: 'uploadBill', run: open }, ...(props.actions ?? [])])
</script>

<template>
  <PageHeader :title="t('accounting.bills.title')" :actions="all">
    <template #tabs>
      <Tabs :model-value="view" :items="tabs" :label="t('accounting.bills.tabs.label')" />
      <input ref="picker" type="file" name="documents" multiple hidden :accept="accept.join(',')" :aria-label="t('accounting.bills.upload.open')" @change="onPicked">
      <DropOverlay :title="t('accounting.bills.upload.drop')" :accept="accept" @files="upload" />
    </template>
  </PageHeader>
</template>
