<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Textarea from './Textarea.vue'

const reason = ref('Two of the six panels arrived with a chipped edge. The driver noted it on the delivery note, photos are in the order.')
const reported = ref(false)
watch(reason, () => (reported.value = false))
const report = ref(`Visited the site on Dec 14, 2026 with Mr Lindqvist.

Ground floor: all windows are in, the seal of the one beside the stairs is missing.
First floor: frames are set, glass comes on Thursday.
Roof: not started, waits for dry weather.

Next visit on Dec 21, 2026 at 08:00.`)
const slip = ref('Thank you for your order. Please keep the box for a possible return and write to us within 14 days if something is missing.')
const answer = ref('')
const answers = ref<string[]>([])
function send(): void {
  answers.value.push(answer.value.trim())
  answer.value = ''
}
const why = ref('broken')
const vague = computed(() => (why.value.trim().length < 15 ? 'At least 15 characters: which part is broken, and how?' : undefined))
</script>

<template>
  <section>
    <h2>A damaged delivery</h2>
    <form class="stack" @submit.prevent="reported = true">
      <Field label="What is wrong?" hint="Which items, how many, and what happened. The supplier reads it word for word." required>
        <Textarea v-model="reason" name="reason" :limit="500" :rows="4" />
      </Field>
      <div class="actions">
        <Button type="submit" variant="primary" keys="mod+enter" data-action="reportDamage">Report the damage</Button>
        <span v-if="reported" role="status">Reported to Nyberg Glas.</span>
      </div>
    </form>
  </section>

  <section>
    <h2>Report of a site visit</h2>
    <div class="stack">
      <Field label="Site visit" hint="What is done, what is missing, when you go again."><Textarea v-model="report" name="visit" :rows="2" :max-rows="7" /></Field>
    </div>
  </section>

  <section>
    <h2>Packing an order</h2>
    <div class="stack">
      <Field label="Text on the packing slip"><Textarea v-model="slip" name="slip" :limit="100" :rows="2" /></Field>
    </div>
  </section>

  <section>
    <h2>Answering a colleague</h2>
    <div class="stack">
      <div class="talk" aria-live="polite">
        <p><strong>Mats Lindqvist</strong> Can you come on Monday at 08:00 instead?</p>
        <p v-for="(text, index) in answers" :key="index"><strong>You</strong> {{ text }}</p>
      </div>
      <form class="row" @submit.prevent="send">
        <Field label="Your answer to Mats Lindqvist" hide-label required><Textarea v-model="answer" name="answer" :rows="1" placeholder="Write an answer" /></Field>
        <Button type="submit" data-action="sendAnswer">Send</Button>
      </form>
    </div>
  </section>

  <section>
    <h2>Sending goods back</h2>
    <div class="grid">
      <Field label="Terms of the supplier"><Textarea model-value="Payment within 30 days. Goods stay ours until they are paid." name="terms" :rows="2" readonly /></Field>
      <Field label="Internal remark" hint="Only for the purchasing team."><Textarea model-value="Ask for a better price in March." name="remark" :rows="2" disabled /></Field>
      <Field label="Reason for the return" :error="vague"><Textarea v-model="why" name="returnReason" :rows="2" /></Field>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 32rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.talk { display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); overflow-wrap: anywhere; white-space: pre-line; }
.talk strong { margin-inline-end: var(--ui-space-1); font-weight: var(--ui-weight-medium); }
.row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: var(--ui-space-2); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 60rem; }
</style>
