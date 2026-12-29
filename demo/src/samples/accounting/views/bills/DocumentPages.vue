<script setup lang="ts">
// The paper beside the fields: drawn from the row, with a place for every field that was read from it.
// Only the place that needs a look is marked; the others light up with their field.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PageViewer from '../../../../../../ui/blocks/PageViewer/PageViewer.vue'
import type { MarkLink, PageMark } from '../../../../../../ui/blocks/PageViewer/pages'
import DocumentPaper from '../../parts/papers/DocumentPaper.vue'
import { pageOf } from '../../parts/papers/page'
import { rateOf } from '../../rules/posting'
import { lookAt, senderOf, type Document } from '../../state/documents'
import { readAgain, reading } from '../../state/start'

const props = defineProps<{ document: Document; link?: MarkLink | undefined }>()
defineSlots<{ tools?: () => unknown }>()
const { t } = useI18n()

const looks = computed(() => (props.document.kind === 'bill' ? lookAt(props.document.row)?.key : undefined))
const marks = computed((): PageMark[] => {
  return [
    ...(['supplier', 'no', 'date', 'due', 'net', 'vat', 'total'] as const).map((id) => ({ id, label: t(`accounting.bills.field.${id}`, { rate: rateOf(props.document.row.tax) }), quiet: true })),
    { id: 'discount', label: t('accounting.bank.pays.granted'), quiet: true },
    ...(looks.value === 'price' ? [{ id: 'price', label: t('accounting.bills.field.price') }] : []),
  ]
})
/** The amounts are what one says yes to, and the day stands under them: as a strip over the fields the paper comes up with those, not with its letterhead. */
const opensAt = computed(() => (props.document.kind === 'bill' && !props.document.row.reading?.noDue ? 'due' : 'total'))
</script>

<template>
  <PageViewer
    :title="t('accounting.bills.paper.label', { name: senderOf(document) })" :doc="document.id" :opens-at="opensAt" :pages="[pageOf(document)]" :marks="link ? marks : []" :link="link" thumbnails="none"
    :loading="reading === 'loading'" :error="reading === 'failed' ? t('accounting.bills.paper.failed') : undefined" @retry="readAgain()"
  >
    <template #page><DocumentPaper :document="document" /></template>
    <template v-if="$slots.tools" #tools><slot name="tools" /></template>
  </PageViewer>
</template>
