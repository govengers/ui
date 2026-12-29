<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Sheet from '../Sheet/Sheet.vue'
import Switch from '../Switch/Switch.vue'
import { formatBytes, formatCurrency, formatDate } from '../format'
import { vWithin } from '../rows'
import { provideUndo } from '../undo'
import Toast from './Toast.vue'
import { dismiss, toast, type ToastOptions } from './toast'

const { locale, t } = useI18n()
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const invoices = ref([
  { id: '2026-0118', customer: 'Holm Optik', due: '2026-12-18', amount: 1284.5, sent: false, archived: false },
  { id: '2026-0121', customer: 'Kern & Voss', due: '2026-12-21', amount: 640, sent: false, archived: false },
  { id: '2026-0124', customer: 'Bakery Aldana', due: '2027-01-04', amount: 219.9, sent: false, archived: false },
  { id: '2026-0125', customer: 'Studio Marek', due: '2027-01-08', amount: 3568.1, sent: false, archived: false },
])
type Invoice = (typeof invoices.value)[number]
const open = computed(() => invoices.value.filter((invoice) => !invoice.archived))

const down = ref(false)
function send(invoice: Invoice) {
  const key = `send ${invoice.id}`
  if (down.value) return void toast({ key, message: `Invoice ${invoice.id} was not sent`, detail: 'The server does not answer.', variant: 'danger', action: { label: t('ui.retry'), run: () => send(invoice) } })
  invoice.sent = true
  toast({ key, message: `Invoice ${invoice.id} sent to ${invoice.customer}`, variant: 'success' })
}

const { change } = provideUndo()
function archive(invoice: Invoice) {
  return change({ text: `Invoice ${invoice.id} archived`, undone: `Invoice ${invoice.id} is back`, do: () => { invoice.archived = true }, undo: () => { invoice.archived = false } })
}

function save(file: File) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href))
}
/** What lies behind the examples at the top: their buttons work, too. */
const away = ref(true)
const examples = computed((): ToastOptions[] => [
  { message: 'Reading Rent January.pdf', busy: true },
  away.value
    ? { message: '3 invoices archived', action: { label: 'Undo', run: () => { away.value = false } } }
    : { message: '3 invoices are back in the list', action: { label: 'Redo', run: () => { away.value = true } } },
  { message: 'The export is ready', detail: '4 invoices', variant: 'success', action: { label: 'Download', run: () => save(table(invoices.value)) } },
  { message: 'Invoice 2026-0118 was not sent', detail: 'The mail address of Holm Optik does not exist.', variant: 'danger' },
])
const table = (these: readonly Invoice[]) => new File([['number;customer;due;amount', ...these.map(({ id, customer, due, amount }) => [id, customer, due, amount.toFixed(2)].join(';'))].join('\n')], 'invoices.csv', { type: 'text/csv' })
const exporting = ref(false)
async function exportAll() {
  exporting.value = true
  const key = 'export'
  // As they are now: what is archived while it runs is in the file all the same.
  const these = open.value.map((invoice) => ({ ...invoice }))
  toast({ key, message: `Exporting ${these.length} invoices`, busy: true })
  await wait(2500)
  exporting.value = false
  if (down.value) return void toast({ key, message: 'The invoices were not exported', detail: 'The server does not answer.', variant: 'danger', action: { label: t('ui.retry'), run: () => void exportAll() } })
  const file = table(these)
  toast({ key, message: 'The export is ready', detail: `${these.length} invoices, ${formatBytes(file.size, locale.value)}`, variant: 'success', action: { label: 'Download', run: () => save(file) } })
}

const shown = ref(false)
async function copyLink() {
  try {
    await navigator.clipboard.writeText(`${location.origin}/invoices/2026-0125`)
    toast({ message: 'Link copied', variant: 'success' })
  } catch {
    toast({ message: 'The link was not copied', detail: 'This browser does not let the page write to the clipboard.', variant: 'danger' })
  }
}

const scans = ['Rent January.pdf', 'Phone 12-2026.pdf', 'Fuel 2026-12-19.jpg', 'Printer lease.pdf', 'Parking.heic']
async function upload(name: string, place: number) {
  const read = !name.endsWith('.heic')
  toast({ key: name, message: `Reading ${name}`, busy: true })
  await wait(1200 + place * 700)
  if (read) toast({ key: name, message: `${name} filed`, variant: 'success' })
  else toast({ key: name, message: `${name} was not read`, detail: 'Pictures have to be JPG or PNG.', variant: 'danger' })
}

const unsent = computed(() => open.value.filter(({ sent }) => !sent))
let reminder: number | undefined
function closing() {
  const { length } = unsent.value
  reminder = toast({ key: 'closing', message: 'December closes at 18:00', detail: length === 1 ? 'One invoice is not sent yet.' : `${length} invoices are not sent yet.`, variant: 'warning' })
}
const sendAll = () => [...unsent.value].forEach(send)
watch(unsent, ({ length }) => { if (length === 0 && reminder !== undefined) dismiss(reminder) })
</script>

<template>
  <section>
    <h2>How it went</h2>
    <Toast :preview="examples" />
  </section>
  <section>
    <h2>Send, archive, export</h2>
    <div class="tools">
      <Button data-action="exportInvoices" :disabled="exporting" @click="exportAll"><template #icon><Icon name="download" /></template>Export</Button>
      <Switch v-model="down" label="The server is down" />
    </div>
    <TransitionGroup v-within tag="ul" name="ui-list" class="invoices" @before-leave="(row) => row.setAttribute('inert', '')">
      <li v-for="invoice in open" :key="invoice.id" class="invoice">
        <span class="what">{{ invoice.customer }}<span class="muted">{{ invoice.id }}, due {{ formatDate(invoice.due, locale) }}</span></span>
        <span class="amount">{{ formatCurrency(invoice.amount, locale, 'EUR') }}</span>
        <Button size="sm" data-action="sendInvoice" @click="send(invoice)">{{ invoice.sent ? 'Send again' : 'Send' }}</Button>
        <Button size="sm" variant="ghost" data-action="archiveInvoice" :label="`Archive ${invoice.id}`" @click="archive(invoice)"><template #icon><Icon name="archive" /></template></Button>
      </li>
    </TransitionGroup>
    <Toast />
  </section>
  <section>
    <h2>While a panel is open</h2>
    <Button data-action="openInvoice" @click="shown = true">Invoice 2026-0125</Button>
    <Sheet v-model="shown" title="Invoice 2026-0125" :description="`Studio Marek, due ${formatDate('2027-01-08', locale)}`">
      <dl class="facts">
        <div><dt>Shelving, 6 m</dt><dd>{{ formatCurrency(2386.4, locale, 'EUR') }}</dd></div>
        <div><dt>Mounting</dt><dd>{{ formatCurrency(612, locale, 'EUR') }}</dd></div>
        <div><dt>VAT 19%</dt><dd>{{ formatCurrency(569.7, locale, 'EUR') }}</dd></div>
        <div class="total"><dt>Total</dt><dd>{{ formatCurrency(3568.1, locale, 'EUR') }}</dd></div>
      </dl>
      <template #actions>
        <Button data-action="copyLink" @click="copyLink"><template #icon><Icon name="link" /></template>Copy link</Button>
        <Button variant="primary" @click="shown = false">Done</Button>
      </template>
    </Sheet>
  </section>
  <section>
    <h2>Five files at once</h2>
    <Button data-action="uploadScans" @click="scans.forEach(upload)"><template #icon><Icon name="upload" /></template>Upload the scans</Button>
  </section>
  <section>
    <h2>A reminder that goes when it is settled</h2>
    <!-- The last ones of the page: a message that stays stands over them, not on them. -->
    <div class="both" data-toasts-above>
      <Button :disabled="unsent.length === 0" @click="closing">Remind me</Button>
      <Button :disabled="unsent.length === 0" @click="sendAll">Send all</Button>
    </div>
  </section>
</template>

<style scoped>
.both { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); margin-block-start: calc(-1 * var(--ui-space-2)); padding-block-start: var(--ui-space-2); }
.tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-3); max-width: 44rem; margin-block-end: var(--ui-space-3); }
.invoices { position: relative; max-width: 44rem; margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.invoice { display: grid; grid-template-columns: minmax(0, 1fr) auto auto auto; align-items: center; gap: var(--ui-space-2) var(--ui-space-3); width: 100%; padding-block: var(--ui-space-2); }
.invoice + .invoice { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.what { display: grid; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.facts { display: grid; gap: var(--ui-space-3); margin: 0; }
.facts div { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.facts dd { margin: 0; }
.total { padding-block-start: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); font-weight: var(--ui-weight-semibold); }
@media (max-width: 30rem) {
  .invoice { grid-template-columns: minmax(0, 1fr) auto auto; }
  .amount { grid-column: 2 / -1; text-align: end; }
  .amount + * { grid-column: 2; }
}
</style>
