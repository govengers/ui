<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from './Button/Button.vue'
import Checkbox from './Checkbox/Checkbox.vue'
import Icon from './Icon/Icon.vue'
import Kbd from './Kbd/Kbd.vue'
import Switch from './Switch/Switch.vue'
import Toast from './Toast/Toast.vue'
import { useChanged } from './changed'
import { formatCurrency, formatDate } from './format'
import { vWithin } from './rows'
import { provideUndo, together } from './undo'

const { t, locale } = useI18n()
const receipts = ref([
  { id: 'B-311', shop: 'Bahn, Hamburg to Kassel', person: 'Ines Halvorsen', date: '2026-12-02', amount: 74.9, archived: false },
  { id: 'B-314', shop: 'Hotel am Wehr, 2 nights', person: 'Ines Halvorsen', date: '2026-12-04', amount: 218, archived: false },
  { id: 'B-319', shop: 'Parking, Messe Nord', person: 'Tomasz Wrona', date: '2026-12-09', amount: 14.5, archived: false },
  { id: 'B-320', shop: 'Lunch with Aldermann & Söhne', person: 'Tomasz Wrona', date: '2026-12-09', amount: 96.3, archived: false },
  { id: 'B-327', shop: 'Printer paper, 5 boxes', person: 'Leyla Sandkamp', date: '2026-12-15', amount: 112.45, archived: false },
  { id: 'B-330', shop: 'Taxi, airport', person: 'Leyla Sandkamp', date: '2026-12-18', amount: 38.2, archived: false },
])
type Receipt = (typeof receipts.value)[number]
const open = computed(() => receipts.value.filter((receipt) => !receipt.archived))
const total = computed(() => open.value.reduce((sum, receipt) => sum + receipt.amount, 0))
const { changed } = useChanged(total)
const chosen = ref<string[]>([])

// The server: it answers after a moment, or not at all.
const down = ref(false)
async function save(receipt: Receipt, archived: boolean) {
  receipt.archived = archived
  await new Promise((resolve) => setTimeout(resolve, 60))
  if (!down.value) return
  receipt.archived = !archived
  throw new TypeError('Failed to fetch')
}

const { change, undo, redo, undoable, redoable } = provideUndo()
const ticked = computed(() => open.value.filter(({ id }) => chosen.value.includes(id)))
function archive(...these: Receipt[]) {
  const what = these.length === 1 ? these[0]!.shop : `${these.length} receipts`
  return change({
    text: `${what} archived`,
    undone: `${what} ${these.length === 1 ? 'is' : 'are'} back in the list`,
    failed: `${what} could not be archived`,
    ...together(these, (receipt) => save(receipt, true), (receipt) => save(receipt, false)),
  })
}
</script>

<template>
  <section>
    <h2>Receipts to sort out</h2>
    <div class="tools">
      <Button data-action="archiveReceipts" :disabled="ticked.length === 0" @click="archive(...ticked)">
        <template #icon><Icon name="archive" /></template>{{ ticked.length > 1 ? `Archive ${ticked.length} receipts` : 'Archive' }}
      </Button>
      <Switch v-model="down" class="server" label="The server is down" />
      <span class="history">
        <Button variant="ghost" :label="undoable ? t('ui.undoOf', { change: undoable }) : t('ui.undo')" keys="mod+z" :disabled="!undoable" @click="undo"><template #icon><Icon name="undo-2" /></template></Button>
        <Button variant="ghost" :label="redoable ? t('ui.redoOf', { change: redoable }) : t('ui.redo')" keys="mod+shift+z" :disabled="!redoable" @click="redo"><template #icon><Icon name="redo-2" /></template></Button>
      </span>
    </div>
    <TransitionGroup v-within tag="ul" name="ui-list" class="receipts" @before-leave="($event as HTMLElement).inert = true">
      <li v-for="receipt in open" :key="receipt.id" class="receipt">
        <Checkbox :model-value="chosen" :value="receipt.id" :label="receipt.shop" hide-label @update:model-value="chosen = $event as string[]" />
        <span class="what">{{ receipt.shop }}<span class="muted">{{ receipt.person }}, <span class="day">{{ formatDate(receipt.date, locale) }}</span></span></span>
        <span class="amount">{{ formatCurrency(receipt.amount, locale, 'EUR') }}</span>
        <Button variant="ghost" :label="`Archive ${receipt.shop}`" data-action="archiveReceipt" @click="archive(receipt)"><template #icon><Icon name="archive" /></template></Button>
      </li>
    </TransitionGroup>
    <p class="total"><span>{{ open.length === 1 ? '1 receipt' : `${open.length} receipts` }}</span><strong><span :class="{ 'ui-changed': changed }">{{ formatCurrency(total, locale, 'EUR') }}</span></strong></p>
    <p class="muted keys"><Kbd keys="mod+z" /> takes back, <Kbd keys="mod+shift+z" /> does again. Several at once are one step.</p>
    <Toast />
  </section>
</template>

<style scoped>
.tools, .receipts, .total { max-width: 46rem; }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); margin-block-end: var(--ui-space-2); }
.history { display: inline-flex; margin-inline-start: auto; }
.receipts { position: relative; margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.receipt { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: var(--ui-space-3); width: 100%; padding-block: var(--ui-space-2); }
.receipt + .receipt { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.what { display: grid; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.day { white-space: nowrap; }
.total { display: flex; justify-content: space-between; margin-block: var(--ui-space-3); }
@media (hover: none) { .keys { display: none; } }
@media (max-width: 40rem) { .server { order: 1; flex-basis: 100%; } }
</style>
