<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { MenuItem } from '../Menu/Menu.vue'
import SegmentedControl from '../SegmentedControl/SegmentedControl.vue'
import { useSubmit } from '../submit'
import Textarea from '../Textarea/Textarea.vue'
import SplitButton from './SplitButton.vue'

/** One line per section says what a press did. */
const outcome = reactive<Record<string, string>>({})
const message = ref('Our glazier is with you on Thursday between 08:00 and 10:00. Please keep the side entrance free, he comes with the crane.')
const draft = ref('Draft of 16:38')
const sent = ref('')
/** The way decides what follows: when it goes out, and what becomes of the request. While it runs, the text stands as it goes out. */
const usual = 'Sent at 16:42.'
let way = usual
const answer = ref<HTMLFormElement | null>(null)
const { form, errors, busy } = useSubmit(async () => {
  const says = way
  await new Promise((resolve) => setTimeout(resolve, 900))
  await settle(says)
})
/** By the form, so that every way asks for a text, and for this one time. */
function send(says: string) {
  way = says
  answer.value?.requestSubmit()
  way = usual
}
const ways: MenuItem[] = [
  { label: 'Send tomorrow at 08:00', hint: 'Before they open, not in the middle of the night', action: 'sendAnswer', run: () => send('It goes out tomorrow at 08:00.') },
  { label: 'Send and close the request', hint: 'It leaves your list, an answer opens it again', action: 'sendAnswer', run: () => send('Sent at 16:42. The request is closed.') },
]
/** What was sent is no draft any more. The focus goes to the Button that comes in the place of this one. */
async function settle(says: string) {
  const back = rememberFocus()
  sent.value = says
  await nextTick()
  back()
}

const reasons: MenuItem[] = [
  { label: 'Close as duplicate', action: 'closeIssue', run: () => { outcome['issue'] = 'Closed as a duplicate.' } },
  { label: 'Close, will not be done', action: 'closeIssue', run: () => { outcome['issue'] = 'Closed, it will not be done.' } },
]

/** An order that can be printed in other ways, too. */
const papersAt = (where: string): MenuItem[] => ['Delivery note only', 'Labels only'].map((label) => ({ label, action: 'printOrder', run: () => { outcome[where] = `${label}: 1 page.` } }))
const printAll = (where: string) => { outcome[where] = 'Order, delivery note and labels: 4 pages.' }

const phases = [{ value: 'rest', label: 'At rest' }, { value: 'runs', label: 'It runs' }, { value: 'done', label: 'It went through' }] as const
const phase = ref<(typeof phases)[number]['value']>('rest')
</script>

<template>
  <section>
    <h2>Answering a customer, now or in another way</h2>
    <form ref="answer" class="answer" v-bind="form">
      <Card title="Water under the door of hall 2">
        <Field v-if="!sent" label="To Kulturhaus Kranspeicher" :error="errors['answer']"><Textarea v-model="message" name="answer" :rows="3" :readonly="busy" required /></Field>
        <p v-else class="message">{{ message }}</p>
        <template #footer>
          <div class="foot">
            <span class="muted" role="status">{{ sent || draft }}</span>
            <Button v-if="sent" @click="settle('')">Take it back</Button>
            <template v-else>
              <Button variant="ghost" data-action="saveDraft" :disabled="busy" @click="draft = 'Draft of 16:42'">Save draft</Button>
              <SplitButton type="submit" :items="ways" menu-label="Other ways to send" data-action="sendAnswer" :loading="busy">Send</SplitButton>
            </template>
          </div>
        </template>
      </Card>
    </form>
  </section>
  <section>
    <h2>Quieter, beside the main action of the page</h2>
    <div class="row">
      <Button variant="primary" data-action="addComment" @click="outcome['issue'] = 'Your comment stands under it.'">Comment</Button>
      <SplitButton variant="secondary" :items="reasons" menu-label="Other reasons to close" data-action="closeIssue" @click="outcome['issue'] = 'Closed as done.'"><template #icon><Icon name="circle-check" /></template>Close issue</SplitButton>
      <span class="muted" role="status">{{ outcome['issue'] }}</span>
    </div>
  </section>
  <section>
    <h2>A call, moment by moment: both wait, the main one says so</h2>
    <SegmentedControl v-model="phase" label="Moment of the call" :options="phases" />
    <div class="row under">
      <SplitButton v-for="variant in (['primary', 'secondary'] as const)" :key="variant" :variant="variant" :items="papersAt('moment')" menu-label="Other things to print" data-action="printOrder" :loading="phase === 'runs'" :done="phase === 'done'" @click="printAll('moment')">Print all</SplitButton>
      <span class="muted" role="status">{{ phase === 'rest' ? outcome['moment'] : '' }}</span>
    </div>
  </section>
  <section>
    <h2>Not now, and why: both say it</h2>
    <SplitButton :items="ways" menu-label="Other ways to send" disabled reason="The request is with Nora Berg. Take it over first.">Send answer</SplitButton>
  </section>
  <section>
    <h2>Three sizes, and the full width of a phone</h2>
    <div class="row">
      <SplitButton v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" :size="size" :items="papersAt('print')" menu-label="Other things to print" variant="secondary" data-action="printOrder" @click="printAll('print')">Print all</SplitButton>
    </div>
    <div class="phone"><SplitButton :items="papersAt('print')" menu-label="Other things to print" block data-action="printOrder" @click="printAll('print')">Print all</SplitButton></div>
    <p class="muted under" role="status">{{ outcome['print'] }}</p>
  </section>
  <section>
    <h2>One way only: a Button</h2>
    <div class="row">
      <SplitButton :items="[]" data-action="requestApproval" @click="outcome['ask'] = 'Nora Berg has been asked.'">Ask for approval</SplitButton>
      <span class="muted" role="status">{{ outcome['ask'] }}</span>
    </div>
  </section>
</template>

<style scoped>
.answer { max-width: 32rem; }
.answer p { margin: 0; }
.message { max-width: 60ch; white-space: pre-wrap; overflow-wrap: anywhere; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: end; gap: var(--ui-space-2); width: 100%; }
.foot > .muted { margin-inline-end: auto; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
p.under { margin-block-end: 0; }
.under { margin-block-start: var(--ui-space-3); }
.phone { max-width: 20rem; margin-block-start: var(--ui-space-4); }
@media (width < 30rem) { .foot > .muted { flex-basis: 100%; } }
</style>
