<script setup lang="ts">
// One printed page at whatever width it is given. It is drawn from its data (papers/), light in both
// themes, and as an image: `marked` puts a highlighter over the blocks with these ids, `pointed` draws a
// line round the one that is looked at now.
import { computed, onMounted, onUpdated, useTemplateRef, watch, type Component } from 'vue'
import type { Sheet } from '../papers'
import AnnualAccounts from './AnnualAccounts.vue'
import BankStatement from './BankStatement.vue'
import Certificate from './Certificate.vue'
import ContractPage from './ContractPage.vue'
import DeliveryNote from './DeliveryNote.vue'
import DestructionRecord from './DestructionRecord.vue'
import EnergyBill from './EnergyBill.vue'
import InstructionPage from './InstructionPage.vue'
import InvoiceEckwardt from './InvoiceEckwardt.vue'
import InvoiceHarkemper from './InvoiceHarkemper.vue'
import InvoiceLohrmann from './InvoiceLohrmann.vue'
import InvoiceQuandel from './InvoiceQuandel.vue'
import LetterPage from './LetterPage.vue'
import LightingPlan from './LightingPlan.vue'
import SubstancePage from './SubstancePage.vue'
import TemperatureLog from './TemperatureLog.vue'
import { liveryOf } from './livery'
import './faces.css'
import './sheet.css'

const props = defineProps<{ sheet: Sheet; marked?: readonly string[] | undefined; pointed?: string | null | undefined }>()

/** Every supplier prints its own invoice. */
const invoices: Record<string, Component> = { harkemper: InvoiceHarkemper, quandel: InvoiceQuandel, lohrmann: InvoiceLohrmann, eckwardt: InvoiceEckwardt }
const pages: Record<Exclude<Sheet['kind'], 'invoice'>, Component> = {
  energy: EnergyBill, delivery: DeliveryNote, contract: ContractPage, letter: LetterPage, certificate: Certificate, log: TemperatureLog, statement: BankStatement,
  accounts: AnnualAccounts, instruction: InstructionPage, substance: SubstancePage, plan: LightingPlan, destruction: DestructionRecord,
}
const page = computed(() => (props.sheet.kind === 'invoice' ? invoices[props.sheet.from]! : pages[props.sheet.kind]))
const style = computed(() => {
  const { face, ink, size } = liveryOf(props.sheet.from)
  return { '--sheet-face': face, '--sheet-ink': ink, '--sheet-size': size ?? 10 }
})

const root = useTemplateRef('root')
function mark(): void {
  for (const old of root.value?.querySelectorAll('[data-marked]') ?? []) old.removeAttribute('data-marked')
  const put = (block: string, how: '' | 'now'): void => root.value?.querySelector(`[data-block="${CSS.escape(block)}"]`)?.setAttribute('data-marked', how)
  for (const block of props.marked ?? []) put(block, '')
  if (props.pointed) put(props.pointed, 'now')
}
/** The same id under the name PageViewer looks for. */
function name(): void {
  for (const block of root.value?.querySelectorAll<HTMLElement>('[data-block]') ?? []) block.dataset['mark'] = block.dataset['block']
}
onMounted(() => { name(); mark() })
onUpdated(() => { name(); mark() })
watch(() => [props.marked, props.pointed], mark, { flush: 'post' })
</script>

<template>
  <article ref="root" class="sheet" :data-wear="sheet.wear" :style="style" lang="en"><div class="sheet__page"><component :is="page" :sheet="sheet" /></div></article>
</template>
