<script setup lang="ts">
// The paper beside the fields: as large as its place is wide, or its small print could not be read, and
// what somebody is writing is marked on it.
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
/** The width, and it stays: a page that grew towards every field would never stand still. */
const zoom = ref<Scale>('width')
/** Whoever wants to read every word has it in one press, and the whole of the page again in the next. */
const readable = computed(() => zoom.value === 1)
const marks = computed((): PageMark[] => (props.invoice.no !== '' ? [] : [
  ...(['customer', 'date', 'delivered', 'due', 'note'] as const).map((id) => ({ id, label: t(`accounting.invoice.field.${id}`), quiet: true })),
  ...props.invoice.lines.map((line, index) => ({ id: `line-${index}`, label: line.text, quiet: true })),
]))
</script>

<template>
  <PageViewer v-model:zoom="zoom" :title="t('accounting.invoices.detail.paper', { number: invoice.no || t('accounting.state.invoice.draft') })" :pages="pages.length" :marks="marks" :link="link" :loading="loading" thumbnails="none" @mark="emit('mark', $event)">
    <template #page="{ number }"><InvoicePaper :invoice="invoice" :number="number" /></template>
    <template #tools><Button size="sm" variant="ghost" :label="t('accounting.invoice.readable')" :aria-pressed="readable" @click="zoom = readable ? 'width' : 1"><template #icon><Icon name="zoom-in" /></template></Button><Button size="sm" variant="ghost" :label="t('accounting.invoice.print')" @click="emit('print')"><template #icon><Icon name="printer" /></template></Button></template>
  </PageViewer>
</template>
