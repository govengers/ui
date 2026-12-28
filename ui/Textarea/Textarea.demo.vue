<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Textarea from './Textarea.vue'

const reason = ref('Two of the six panels arrived with a chipped edge. The driver noted it on the delivery note, photos are in the order.')
const reported = ref(false)
watch(reason, () => (reported.value = false))
const report = ref(`Visited the site on 14.12.2026 with Mr Lindqvist.

Ground floor: all windows are in, the seal of the one beside the stairs is missing.
First floor: frames are set, glass comes on Thursday.
Roof: not started, waits for dry weather.

Next visit on 21.12.2026 at 08:00.`)
const slip = ref('Thank you for your order. Please keep the box for a possible return and write to us within 14 days if something is missing.')
const answer = ref('')
const answers = ref<string[]>([])
function send(): void {
  if (answer.value.trim()) answers.value.push(answer.value.trim())
  answer.value = ''
}
const short = 'broken'
const why = ref(short)
</script>

<template>
  <section>
    <h2>Reporting a damaged delivery</h2>
    <form class="stack" @submit.prevent="reported = true">
      <Field label="What is wrong?" hint="Which items, how many, and what happened. The supplier reads it word for word." required>
        <Textarea v-model="reason" name="reason" :limit="500" :rows="4" />
      </Field>
      <div class="actions">
        <Button type="submit" variant="primary" data-action="reportDamage">Report the damage</Button>
        <span v-if="reported" role="status">Reported to Nyberg Glas.</span>
      </div>
    </form>
  </section>

  <section>
    <h2>A report that grows while it is written</h2>
    <div class="stack">
      <Field label="Site visit" hint="It grows up to seven lines, then it scrolls."><Textarea v-model="report" name="visit" :rows="2" :max-rows="7" /></Field>
    </div>
  </section>

  <section>
    <h2>Longer than what fits on the slip</h2>
    <div class="stack">
      <Field label="Text on the packing slip"><Textarea v-model="slip" name="slip" :limit="100" :rows="2" /></Field>
    </div>
  </section>

  <section>
    <h2>A short answer, as high as its Button</h2>
    <div class="stack">
      <div class="talk" aria-live="polite">
        <p><strong>Mats Lindqvist</strong> Can you come on Monday at 08:00 instead?</p>
        <p v-for="(text, index) in answers" :key="index"><strong>You</strong> {{ text }}</p>
      </div>
      <form class="row" @submit.prevent="send">
        <Textarea v-model="answer" name="answer" :rows="1" aria-label="Your answer to Mats Lindqvist" placeholder="Write an answer" />
        <Button type="submit" data-action="sendAnswer">Send</Button>
      </form>
    </div>
  </section>

  <section>
    <h2>What was refused, and what cannot be changed here</h2>
    <div class="grid">
      <Field label="Terms of the supplier"><Textarea model-value="Payment within 30 days. Goods stay ours until they are paid." name="terms" :rows="2" readonly /></Field>
      <Field label="Internal remark" hint="Only for the purchasing team."><Textarea model-value="Ask for a better price in March." name="remark" :rows="2" disabled /></Field>
      <Field label="Reason for the return" :error="why === short ? 'Write what is wrong with it, the supplier asks for that.' : undefined"><Textarea v-model="why" name="returnReason" :rows="2" /></Field>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 32rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.talk { display: grid; gap: var(--ui-space-2); font-size: var(--ui-text-sm); overflow-wrap: anywhere; white-space: pre-line; }
.talk strong { margin-inline-end: var(--ui-space-1); font-weight: var(--ui-weight-medium); }
.row { display: flex; align-items: flex-end; gap: var(--ui-space-2); }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 60rem; }
</style>
