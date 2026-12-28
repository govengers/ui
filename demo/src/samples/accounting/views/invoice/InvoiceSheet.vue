<script setup lang="ts">
// The paper beside the fields: always seen whole, and what somebody is writing is marked on it.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { MarkLink, PageMark } from '../../../../../../ui/blocks/PageViewer/pages'
import PageViewer from '../../../../../../ui/blocks/PageViewer/PageViewer.vue'
import type { Scale } from '../../../../../../ui/zoom'
import InvoicePaper from '../../parts/InvoicePaper.vue'
import { useInvoicePages } from '../../parts/invoicePages'
import type { Invoice } from '../../rules/types'

const props = defineProps<{ invoice: Invoice; link: MarkLink; loading: boolean }>()
const emit = defineEmits<{ mark: [id: string]; print: [] }>()
const { t } = useI18n()
const { pages } = useInvoicePages(() => props.invoice)
/** Whole from the start: a page that grew towards every field would never stand still. */
const zoom = ref<Scale>('whole')
const marks = computed((): PageMark[] => (props.invoice.no !== '' ? [] : [
  ...(['customer', 'date', 'delivered', 'due', 'note'] as const).map((id) => ({ id, label: t(`accounting.invoice.field.${id}`), quiet: true })),
  ...props.invoice.lines.map((line, index) => ({ id: `line-${index}`, label: line.text, quiet: true })),
]))
</script>

<template>
  <PageViewer v-model:zoom="zoom" :title="t('accounting.invoices.detail.paper', { number: invoice.no || t('accounting.state.invoice.draft') })" :pages="pages.length" :marks="marks" :link="link" :loading="loading" thumbnails="none" @mark="emit('mark', $event)">
    <template #page="{ number }"><InvoicePaper :invoice="invoice" :number="number" /></template>
    <template #tools><Button size="sm" variant="ghost" :label="t('accounting.invoice.print')" @click="emit('print')"><template #icon><Icon name="printer" /></template></Button></template>
  </PageViewer>
</template>
