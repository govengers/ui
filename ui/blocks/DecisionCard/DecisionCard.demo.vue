<script setup lang="ts">
import { computed, ref } from 'vue'
import DecisionCard from './DecisionCard.vue'
import type { Decision, DecisionAnswer, DecisionStatus, DecisionValue } from './decision'
import Button from '../../Button/Button.vue'

const opened = Date.now()
/** So many minutes before the page was opened: no time moves because something on it changes. */
const ago = (minutes: number): string => new Date(opened - minutes * 60_000).toISOString()
const tomorrow = (hour: number): string => { const date = new Date(); date.setDate(date.getDate() + 1); date.setHours(hour, 0, 0, 0); return date.toISOString() }
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// A battery for a forklift that stands still: four days against 150.00.
const express = ref(true)
const battery = computed((): DecisionValue[] => [
  { label: 'Amount', value: express.value ? '1,842.60 EUR' : '1,692.60 EUR', lead: true },
  ...(express.value ? [{ label: 'Of that for express', value: '150.00 EUR' }] : []),
  { label: 'Supplier', value: 'Halvorsen Energy' },
  express.value ? { label: 'Arrives', value: 'Thursday, 7 AM', was: 'Monday' } : { label: 'Arrives', value: 'Monday' },
  { label: 'Repair budget', value: express.value ? '742.80 EUR' : '892.80 EUR', was: '2,585.40 EUR' },
])
/** Declined, it is ordered all the same, only slower: the card then shows what was ordered. */
async function order({ approved }: Decision): Promise<void> {
  await wait(700)
  express.value = approved
}
const reasons = ['Too expensive', 'It can wait until Monday', 'Forklift 5 is free until then']
const decide = async (): Promise<void> => { await wait(700) }

const deletion: DecisionValue[] = [
  { label: 'Customers', value: '214, without an order since 2019' },
  { label: 'Also deleted', value: '1,306 addresses, 480 notes' },
]
const holidays = [
  { key: 'planned', label: 'At 2 PM, as planned', description: 'Six people stay. Last year eleven orders came in after noon.' },
  { key: 'noon', label: 'At noon', description: 'Saves a second shift. The 1:15 PM truck has to come a day earlier.' },
  { key: 'closed', label: 'Closed all day', description: 'Four customers have to be told today.' },
]

// Somebody else has to say yes, and it is late.
const crane: DecisionValue[] = [
  { label: 'Costs', value: '643.50 EUR', lead: true },
  { label: 'When', value: 'Friday, 10 AM to 2 PM' },
  { label: 'For', value: '12 deck hatches, Lindqvist Boats' },
]
// Refused at first: part of it was paid meanwhile. The card then shows the new amount, and what one wrote stays.
const paid = ref(false)
const goodwill = computed((): DecisionValue[] => [
  { label: 'Invoice', value: 'RE-2302, Harbek' },
  ...(paid.value ? [{ label: 'Paid today', value: '200.00 EUR' }] : []),
  { label: 'To pay', value: paid.value ? '944.56 EUR' : '1,144.56 EUR', was: paid.value ? '1,004.80 EUR' : '1,204.80 EUR', lead: true },
])
async function late(): Promise<void> {
  await wait(500)
  if (paid.value) return
  paid.value = true
  throw Object.assign(new Error('Harbek paid 200.00 EUR in the meantime. Please check the new amount.'), { status: 409 })
}

const status = ref<DecisionStatus>('approved')
const answer = ref<DecisionAnswer | undefined>({ by: 'you', at: ago(1) })
async function takeBack(): Promise<void> {
  await wait(400)
  status.value = 'open'
  answer.value = undefined
}
async function answered({ approved, reason }: Decision): Promise<void> {
  await wait(400)
  status.value = approved ? 'approved' : 'declined'
  answer.value = { by: 'you', at: new Date().toISOString(), reason }
}
</script>

<template>
  <section>
    <h2>An express order that has to go out within the hour</h2>
    <div class="column">
      <DecisionCard
        title="Order the battery for forklift 3 by express?"
        :by="{ name: 'Tomasz Wrona' }" :asked-at="ago(12)" :due="ago(-48)"
        :values="battery"
        approve-label="Order for 1,842.60 EUR" decline-label="Order without express"
        approved-as="Ordered by express" declined-as="Ordered without express"
        if-approved="It ships tonight and cannot be returned once it is charged."
        if-declined="It arrives on Monday for 1,692.60&nbsp;EUR. Forklift 3 is out of service until then."
        :reasons="reasons" reason-label="Why not by express?" :decide="order" action="decideRequest"
      >
        <template #extra><Button variant="ghost" href="mailto:tomasz.wrona@halden.example?subject=Battery%20for%20forklift%203">Ask Tomasz</Button></template>
      </DecisionCard>
    </div>
  </section>
  <section>
    <h2>Something that cannot be undone, and a question with three answers</h2>
    <div class="two">
      <DecisionCard title="Delete 214 customers for good?" by="Retention check" :asked-at="ago(190)" :values="deletion" danger approve-label="Delete 214 customers" decline-label="Keep customers" if-approved="They are deleted at once, from the archive too." reason="none" :decide="decide" action="decideWrites" />
      <DecisionCard title="When do we close on December 31?" by="Ruth Zellmer" :asked-at="ago(60 * 26)" :due="tomorrow(10)" :choices="holidays" :decide="decide" action="answerQuestion" />
    </div>
  </section>
  <section>
    <h2>Approved, declined, expired, withdrawn, and approved but failed</h2>
    <div class="two">
      <DecisionCard title="Pay invoice RE-2291 from Halvorsen Energy" :values="[{ label: 'Amount', value: '418.60 EUR' }]" :status="status" :answer="answer" :take-back="takeBack" :decide="answered" action="decideRequest" />
      <DecisionCard title="Hire a second crane for Friday" :values="[{ label: 'Costs', value: '812.40 EUR' }]" status="declined" :answer="{ by: 'Ruth Zellmer', at: ago(60 * 30), reason: 'The harbour crane is free from 10 AM. Ask them first.' }" />
      <DecisionCard title="Extend the offer for Lindqvist Boats" status="expired" />
      <DecisionCard title="Move the stock count to Sunday" status="withdrawn" :answer="{ by: 'Mira Hoffmann', at: ago(60 * 50) }" />
      <DecisionCard title="Delete order SO-20377" :values="[{ label: 'Customer', value: 'Harbek' }]" status="approved" :answer="{ by: 'Aylin Demir', at: ago(35) }" error="The order has already shipped and can no longer be deleted." />
    </div>
  </section>
  <section>
    <h2>Waiting for somebody else, and an amount that changes meanwhile</h2>
    <div class="two">
      <DecisionCard title="Hire the harbour crane?" by="Aylin Demir" :asked-at="ago(60 * 27)" :due="ago(20)" :values="crane" waits-for="Ruth Zellmer" />
      <DecisionCard title="Take 5% off for the late delivery?" by="Mira Hoffmann" :asked-at="ago(35)" :values="goodwill" reason="required" if-approved="Harbek gets a corrected invoice by email." if-declined="The reminder goes out on Monday." :decide="late" action="decideRequest" text="The hatches arrived nine days late. The contract says nothing about delays." />
    </div>
  </section>
</template>

<style scoped>
.column { max-width: 40rem; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); align-items: start; gap: var(--ui-space-5); }
</style>
