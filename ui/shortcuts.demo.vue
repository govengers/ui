<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from './Badge/Badge.vue'
import Button from './Button/Button.vue'
import Input from './Input/Input.vue'
import Kbd from './Kbd/Kbd.vue'
import ShortcutSheet from './ShortcutSheet/ShortcutSheet.vue'
import Toast from './Toast/Toast.vue'
import { formatCurrency } from './format'
import { swallowRest } from './modal'
import { ariaKeys, useShortcuts } from './shortcuts'
import { provideUndo } from './undo'

const { locale } = useI18n()
type State = 'open' | 'approved' | 'sent back'
const bills = ref([
  { id: 'RE-20488', from: 'Farben Ostendorf', what: 'Wall paint, 14 buckets', amount: 1218.4, state: 'open' as State },
  { id: '4471/26', from: 'Holzhandel Wessel', what: 'Oak boards, second delivery', amount: 3904.65, state: 'open' as State },
  { id: 'V-90211', from: 'Kran Service Rhein', what: 'Crane, 9 and 10 December', amount: 860, state: 'open' as State },
  { id: 'RE-20502', from: 'Farben Ostendorf', what: 'Primer, 6 buckets', amount: 402.18, state: 'open' as State },
  { id: 'A-1187', from: 'Elektro Brandt', what: 'Distribution board, basement', amount: 2475.9, state: 'open' as State },
])
const search = ref('')
const found = computed(() => bills.value.filter((bill) => `${bill.id} ${bill.from} ${bill.what}`.toLowerCase().includes(search.value.trim().toLowerCase())))
const current = ref(bills.value[0]!.id)
const bill = computed(() => found.value.find((one) => one.id === current.value) ?? found.value[0])
const list = useTemplateRef<HTMLElement>('list')

/** Another one is open. The focus goes along where it stood in the list, so that the two never differ. */
async function show(id: string | undefined, always = false) {
  if (id === undefined) return
  const inList = always || list.value?.contains(document.activeElement)
  current.value = id
  await nextTick()
  if (inList) list.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus()
}
function go(by: number) {
  const at = bill.value ? found.value.indexOf(bill.value) : -1
  void show(found.value[Math.min(found.value.length - 1, Math.max(0, at + by))]?.id, true)
}
const { change } = provideUndo()
/** Decides and goes on to the next one that waits. */
function decide(state: State) {
  const one = bill.value
  if (one?.state !== 'open') return
  void change({ text: `${one.from}, ${one.id} ${state}`, undone: `${one.from}, ${one.id} waits again`, do: () => { one.state = state }, undo: () => { one.state = 'open' } })
  const at = found.value.indexOf(one)
  void show([...found.value.slice(at + 1), ...found.value.slice(0, at)].find((other) => other.state === 'open')?.id)
  // The second half of a double click would decide about the next one, which nobody has read.
  swallowRest()
}
const waits = computed(() => bill.value?.state === 'open')

useShortcuts('Invoices to approve', () => [
  { keys: ['j', 'arrowdown'], label: 'Next invoice', run: () => go(1), repeat: true },
  { keys: ['k', 'arrowup'], label: 'Previous invoice', run: () => go(-1), repeat: true },
  { keys: ['a', 'mod+enter'], label: 'Approve and go on', run: () => decide('approved'), when: waits.value },
  { keys: 'r', label: 'Send back', run: () => decide('sent back'), when: waits.value },
  { keys: '/', label: 'Search', run: () => document.querySelector<HTMLInputElement>('[name="bills"]')?.focus() },
])
useShortcuts('Go to', [
  { keys: 'g t', label: 'The first invoice', run: () => void show(found.value[0]?.id) },
])
const sheet = ref(false)
</script>

<template>
  <section>
    <h2>Invoices to approve, without the mouse</h2>
    <div class="desk">
      <div class="side">
        <Input v-model="search" type="search" name="bills" placeholder="Number, supplier" aria-label="Search invoices" />
        <ul ref="list" class="list">
          <li v-for="one in found" :key="one.id">
            <button type="button" class="row" :aria-current="one.id === bill?.id" :tabindex="one.id === bill?.id ? 0 : -1" @focus="current = one.id" @click="show(one.id)">
              <span class="who">{{ one.from }}<span class="muted">{{ one.id }}</span></span>
              <span class="sum">{{ formatCurrency(one.amount, locale, 'EUR') }}<Badge v-if="one.state !== 'open'" size="sm" :variant="one.state === 'approved' ? 'success' : 'warning'">{{ one.state }}</Badge></span>
            </button>
          </li>
        </ul>
        <p v-if="found.length === 0" class="muted">No invoice matches "{{ search }}".</p>
      </div>
      <article v-if="bill" class="bill" aria-live="polite">
        <h3>{{ bill.from }}</h3>
        <p class="muted">{{ bill.id }}, {{ bill.what }}</p>
        <p class="amount">{{ formatCurrency(bill.amount, locale, 'EUR') }}</p>
        <div class="actions">
          <Button variant="primary" :disabled="!waits" :aria-keyshortcuts="ariaKeys('a')" @click="decide('approved')">Approve <Kbd keys="a" hint /></Button>
          <Button :disabled="!waits" :aria-keyshortcuts="ariaKeys('r')" @click="decide('sent back')">Send back <Kbd keys="r" hint /></Button>
        </div>
      </article>
    </div>
    <p class="foot"><Button variant="ghost" size="sm" aria-haspopup="dialog" @click="sheet = true">All shortcuts <Kbd keys="?" hint /></Button></p>
    <ShortcutSheet v-model="sheet" />
    <Toast />
  </section>
</template>

<style scoped>
.desk { display: grid; grid-template-columns: minmax(0, 20rem) minmax(0, 1fr); max-width: 56rem; border: var(--ui-border-width) solid var(--ui-raised-line); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.side { display: grid; align-content: start; gap: var(--ui-space-2); padding: var(--ui-space-3); border-inline-end: var(--ui-border-width) solid var(--ui-divider); }
.list { display: grid; margin: 0; padding: 0; list-style: none; }
.row { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-3); width: 100%; padding: var(--ui-space-2) var(--ui-space-3); border: 0; border-radius: var(--ui-radius-control); background: none; text-align: start; }
@media (hover: hover) { .row:hover { background: var(--ui-surface-2); } }
.row[aria-current="true"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.row[aria-current="true"] .muted { color: inherit; }
.who { display: grid; }
.sum { display: grid; justify-items: end; gap: var(--ui-space-1); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.row[aria-current="true"] .sum { color: inherit; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.bill { padding: var(--ui-space-6); }
.amount { margin-block: var(--ui-space-4) var(--ui-space-6); font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-3); }
.foot { margin-block-start: var(--ui-space-3); }
@media (max-width: 48rem) {
  .desk { grid-template-columns: minmax(0, 1fr); }
  .side { border-inline-end: 0; border-block-end: var(--ui-border-width) solid var(--ui-divider); }
}
</style>
