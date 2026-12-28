<script setup lang="ts">
import { ref } from 'vue'
import DecisionCard from './DecisionCard.vue'
import type { Decision, DecisionStatus, DecisionValue } from './decision'
import Button from '../../Button/Button.vue'

const ago = (minutes: number): string => new Date(Date.now() - minutes * 60_000).toISOString()
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// A battery for a forklift that stands still: two days against 150.00.
const battery: DecisionValue[] = [
  { label: 'Amount', value: '1,840.00 EUR', lead: true },
  { label: 'Supplier', value: 'Halvorsen Energy' },
  { label: 'Arrives', value: 'Thursday, 07:00', was: 'Monday' },
  { label: 'Left for repairs', value: '745.00 EUR', was: '2,585.00 EUR' },
]
const wrongAsked = ['Too expensive', 'It can wait until Monday', 'Ask a second supplier']
const decide = async (): Promise<void> => { await wait(700) }

const deletion: DecisionValue[] = [
  { label: 'Customers', value: '214, without an order since 2019' },
  { label: 'With them', value: '1,306 addresses, 480 notes' },
]
const holidays = [
  { key: 'planned', label: 'Open until 14:00 as planned', description: 'Six people stay. Last year eleven orders came in after noon.' },
  { key: 'noon', label: 'Close at 12:00', description: 'Saves a second shift. The truck at 13:15 has to come a day earlier.' },
  { key: 'closed', label: 'Stay closed', description: 'Four customers have to be told today.' },
]

// Somebody else has to say yes, and it is late.
const crane: DecisionValue[] = [
  { label: 'Costs', value: '640.00 EUR', lead: true },
  { label: 'When', value: 'Friday, 10:00 to 14:00' },
  { label: 'For', value: '12 deck hatches, Lindqvist Boats' },
]
// Refused by the server at first, then taken: what one wrote stays.
const goodwill: DecisionValue[] = [
  { label: 'Invoice', value: 'RE-2302, Harbek' },
  { label: 'To pay', value: '1,140.00 EUR', was: '1,200.00 EUR', lead: true },
]
let tries = 0
async function late(): Promise<void> {
  await wait(500)
  tries += 1
  if (tries < 2) throw Object.assign(new Error('Harbek has paid 200.00 EUR in the meantime. The amount is a new one.'), { status: 409 })
}

const status = ref<DecisionStatus>('approved')
async function takeBack(): Promise<void> {
  await wait(400)
  status.value = 'open'
}
function answered({ approved }: Decision): Promise<void> {
  return wait(400).then(() => { status.value = approved ? 'approved' : 'declined' })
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
        approve-label="Order for 1,840.00 EUR" decline-label="Not by express"
        if-approved="It leaves tonight and cannot be returned once it is charged."
        if-declined="It comes on Monday for 1,690.00 EUR. Forklift 3 stands still until then."
        :reasons="wrongAsked" :decide="decide" action="decideRequest"
      >
        <template #extra><Button variant="ghost">Ask Tomasz</Button></template>
      </DecisionCard>
    </div>
  </section>
  <section>
    <h2>What cannot be undone, and an answer that is not yes or no</h2>
    <div class="two">
      <DecisionCard title="Delete 214 customers for good?" by="Data keeper" :asked-at="ago(190)" :values="deletion" danger approve-label="Delete 214 customers" decline-label="Keep them" if-approved="They are gone at once, also from the archive." reason="none" :decide="decide" action="decideWrites" />
      <DecisionCard title="How long do we open on 31 December?" by="Ruth Zellmer" :asked-at="ago(60 * 26)" :due="ago(-60 * 5)" :choices="holidays" :decide="decide" action="answerQuestion" />
    </div>
  </section>
  <section>
    <h2>Answered, taken back, too late, withdrawn, and one that did not work</h2>
    <div class="two">
      <DecisionCard title="Pay invoice RE-2291 of Halvorsen Energy" :values="[{ label: 'Amount', value: '418.60 EUR' }]" :status="status" :answer="status === 'open' ? undefined : { by: 'you', at: ago(1) }" :take-back="takeBack" :decide="answered" action="decideRequest" />
      <DecisionCard title="Hire a second crane for Friday" :values="[{ label: 'Costs', value: '640.00 EUR' }]" status="declined" :answer="{ by: 'Ruth Zellmer', at: ago(60 * 30), reason: 'The crane of the harbour is free from 10:00. Ask them first.' }" />
      <DecisionCard title="Extend the offer for Lindqvist Boats" status="expired" />
      <DecisionCard title="Move the stock count to Sunday" status="withdrawn" :answer="{ by: 'Mira Hoffmann', at: ago(60 * 50) }" />
      <DecisionCard title="Delete order SO-20377" :values="[{ label: 'Customer', value: 'Harbek' }]" status="approved" :answer="{ by: 'Aylin Demir', at: ago(35) }" error="The order has been shipped and cannot be deleted any more." />
    </div>
  </section>
  <section>
    <h2>Somebody else decides, and an answer the server refuses at first</h2>
    <div class="two">
      <DecisionCard title="Hire the crane of the harbour?" by="Aylin Demir" :asked-at="ago(60 * 27)" :due="ago(20)" :values="crane" waits-for="Ruth Zellmer" />
      <DecisionCard title="Take 5 % off for the late delivery?" by="Mira Hoffmann" :asked-at="ago(35)" :values="goodwill" reason="required" if-approved="Harbek gets a corrected invoice by mail." if-declined="The reminder goes out on Monday." :decide="late" action="decideRequest" text="The hatches came nine days late. Nothing was agreed for that case." />
    </div>
  </section>
</template>

<style scoped>
.column { max-width: 40rem; }
.two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); align-items: start; gap: var(--ui-space-5); }
</style>
