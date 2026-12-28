<script setup lang="ts">
import { ref } from 'vue'
import Button from '../Button/Button.vue'
import Field from '../Field/Field.vue'
import Textarea from './Textarea.vue'

const reason = ref('Two of the six panels arrived with a chipped edge. The driver noted it on the delivery note, photos are in the order.')
const report = ref(`Visited the site on 14.12.2026 with Mr Lindqvist.

Ground floor: all windows are in, the seal of the one beside the stairs is missing.
First floor: frames are set, glass comes on Thursday.
Roof: not started, waits for dry weather.

Next visit on 21.12.2026 at 08:00.`)
const slip = ref('Thank you for your order. Please keep the box for a possible return and write to us within 14 days if something is missing.')
const answer = ref('')
</script>

<template>
  <section>
    <h2>Reporting a damaged delivery</h2>
    <form class="stack" @submit.prevent>
      <Field label="What is wrong?" hint="The supplier reads this word for word." required>
        <Textarea v-model="reason" name="reason" :limit="500" :rows="4" />
      </Field>
      <div><Button type="submit" variant="primary" data-action="reportDamage">Report the damage</Button></div>
    </form>
  </section>

  <section>
    <h2>A report that grows while it is written</h2>
    <div class="stack">
      <Field label="Site visit" hint="It grows up to eight lines, then it scrolls. Pull the corner for more."><Textarea v-model="report" name="visit" :rows="2" :max-rows="8" /></Field>
    </div>
  </section>

  <section>
    <h2>Longer than what fits on the slip</h2>
    <div class="stack">
      <Field label="Text on the packing slip"><Textarea v-model="slip" name="slip" :limit="100" :rows="2" /></Field>
    </div>
  </section>

  <section>
    <h2>One line beside a Button</h2>
    <div class="row">
      <Textarea v-model="answer" name="answer" :rows="1" aria-label="Your answer" placeholder="Write an answer" />
      <Button>Send</Button>
    </div>
  </section>

  <section>
    <h2>Fixed, not available and refused</h2>
    <div class="grid">
      <Field label="Terms of the supplier"><Textarea model-value="Payment within 30 days. Goods stay ours until they are paid." name="terms" :rows="2" readonly /></Field>
      <Field label="Internal remark" hint="Only for the purchasing team."><Textarea model-value="Ask for a better price in March." name="remark" :rows="2" disabled /></Field>
      <Field label="Reason for the return" error="Write what is wrong with it, the supplier asks for that."><Textarea model-value="broken" name="returnReason" :rows="2" /></Field>
    </div>
  </section>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--ui-space-4); max-width: 32rem; }
.row { display: flex; align-items: flex-end; gap: var(--ui-space-2); max-width: 32rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); align-items: start; max-width: 60rem; }
</style>
