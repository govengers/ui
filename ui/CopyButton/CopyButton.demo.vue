<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import Input from '../Input/Input.vue'
import CopyButton from './CopyButton.vue'

const link = 'https://app.example.com/invoices/2026-0417'

// The refused state stands still here: one press against a clipboard that refuses. The button calls
// it while the click runs, so the page has its own clipboard back at once.
const refused = ref<HTMLElement | null>(null)
onMounted(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('refused')) } })
  refused.value?.querySelector('button')?.click()
  Reflect.deleteProperty(navigator, 'clipboard')
})
</script>

<template>
  <section>
    <h2>Beside a value: icon only, the name says what it copies</h2>
    <Card class="narrow">
      <dl class="facts">
        <dt>Invoice number</dt>
        <dd>2026-0417 <CopyButton value="2026-0417" label="Copy invoice number" icon-only /></dd>
        <dt>Customer id</dt>
        <dd>01JX8Q4N7Z <CopyButton value="01JX8Q4N7Z" label="Copy customer id" icon-only /></dd>
      </dl>
    </Card>
  </section>
  <section>
    <h2>With text: ghost, secondary, medium</h2>
    <div class="row">
      <CopyButton :value="link" />
      <CopyButton :value="link" label="Copy link" />
      <CopyButton :value="link" label="Copy link" variant="secondary" />
      <CopyButton :value="link" label="Copy link" variant="secondary" size="md" />
    </div>
  </section>
  <section>
    <h2>Beside a read-only field, selectable by hand</h2>
    <div class="row narrow">
      <Field label="Share link" hide-label class="grow"><Input :model-value="link" name="shareLink" readonly /></Field>
      <CopyButton :value="link" label="Copy link" variant="secondary" size="md" />
    </div>
  </section>
  <section>
    <h2>Refused by the browser: stays until the next press</h2>
    <div ref="refused" class="row"><CopyButton :value="link" label="Copy link" variant="secondary" /></div>
  </section>
</template>

<style scoped>
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.narrow { max-width: 36rem; }
.grow { flex: 1; }
.facts { display: grid; grid-template-columns: max-content 1fr; align-items: center; gap: var(--ui-space-1) var(--ui-space-4); margin: 0; font-size: var(--ui-text-sm); }
.facts dt { color: var(--ui-muted); }
.facts dd { display: flex; align-items: center; gap: var(--ui-space-1); margin: 0; }
</style>
