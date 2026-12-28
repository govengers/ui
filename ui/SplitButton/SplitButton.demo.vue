<script setup lang="ts">
import { ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Icon from '../Icon/Icon.vue'
import type { MenuItem } from '../Menu/Menu.vue'
import { useSubmit } from '../submit'
import SplitButton from './SplitButton.vue'

const lines = [
  ['Programme spring 2027, 1.500 pcs', '2.760,00'],
  ['Season posters A2, 800 pcs', '1.360,00'],
  ['VAT 7 % on 2.760,00', '193,20'],
  ['VAT 19 % on 1.360,00', '258,40'],
]
const said = ref('Draft, saved 09:14')
/** The number is given once; the way decides what follows. */
const after = ref('It is on its way to the Kulturhaus.')
const { submit, busy, done } = useSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 900))
  said.value = `Issued as RE-2026-0196. ${after.value}`
})
function issue(then: string) {
  after.value = then
  void submit()
}
const ways: MenuItem[] = [
  { label: 'Issue and write another', hint: 'Sends it, then opens the next for the same customer', action: 'issueInvoice', run: () => issue('It is on its way, and the next one is open.') },
  { label: 'Issue without sending', hint: 'It gets its number, you hand it over yourself', action: 'issueInvoice', run: () => issue('Nothing was sent.') },
]

const closed = ref('')
const reasons: MenuItem[] = [
  { label: 'Close as duplicate', action: 'closeIssue', run: () => { closed.value = 'Closed as duplicate.' } },
  { label: 'Close, will not be done', action: 'closeIssue', run: () => { closed.value = 'Closed, will not be done.' } },
]
</script>

<template>
  <section>
    <h2>Issuing an invoice, the usual way or another</h2>
    <Card class="invoice">
      <template #header><h3>Kulturhaus Kranspeicher e.V.</h3></template>
      <p class="total">4.571,60 €</p>
      <p class="muted" role="status">{{ said }}</p>
      <dl class="lines"><div v-for="[what, amount] in lines" :key="what"><dt>{{ what }}</dt><dd>{{ amount }}</dd></div></dl>
      <template #footer>
        <div class="foot">
          <Button variant="ghost">Discard</Button>
          <SplitButton :items="ways" menu-label="Other ways to issue" data-action="issueInvoice" :loading="busy" :done="done" @click="issue('It is on its way to the Kulturhaus.')">Issue and send</SplitButton>
        </div>
      </template>
    </Card>
  </section>
  <section>
    <h2>Quieter, beside the main action of the page</h2>
    <div class="row">
      <Button variant="primary" data-action="addComment">Comment</Button>
      <SplitButton variant="secondary" :items="reasons" menu-label="Other reasons to close" data-action="closeIssue" @click="closed = 'Closed as done.'"><template #icon><Icon name="circle-check" /></template>Close issue</SplitButton>
      <span class="muted" role="status">{{ closed }}</span>
    </div>
  </section>
  <section>
    <h2>While it works, when it went through, and when it cannot be done</h2>
    <div class="row">
      <SplitButton :items="ways" loading>Issue and send</SplitButton>
      <SplitButton :items="ways" variant="secondary" loading>Issue and send</SplitButton>
      <SplitButton :items="ways" done>Issue and send</SplitButton>
      <SplitButton :items="ways" disabled reason="November is filed. Use a date from 01.12.2026.">Issue and send</SplitButton>
      <SplitButton :items="ways" variant="secondary" disabled>Issue and send</SplitButton>
    </div>
  </section>
  <section>
    <h2>Three sizes, and the full width of a phone</h2>
    <div class="row">
      <SplitButton v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" :size="size" :items="ways" variant="secondary">Issue and send</SplitButton>
    </div>
    <div class="phone"><SplitButton :items="ways" block>Issue and send</SplitButton></div>
  </section>
  <section>
    <h2>Somebody who may do it one way only sees a Button</h2>
    <SplitButton :items="[]">Issue and send</SplitButton>
  </section>
</template>

<style scoped>
.invoice { max-width: 32rem; }
.invoice h3 { font-size: var(--ui-text-lg); }
.total { font-size: var(--ui-text-2xl); font-weight: var(--ui-weight-semibold); }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.lines { display: grid; gap: var(--ui-space-1); margin: var(--ui-space-4) 0 0; font-size: var(--ui-text-sm); }
.lines div { display: flex; justify-content: space-between; gap: var(--ui-space-4); }
.lines dd { margin: 0; }
.foot { display: flex; flex-wrap: wrap; justify-content: end; gap: var(--ui-space-2); width: 100%; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.phone { max-width: 20rem; margin-block-start: var(--ui-space-4); }
</style>
