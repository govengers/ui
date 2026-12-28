<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Field from '../Field/Field.vue'
import { rememberFocus } from '../focus'
import Icon from '../Icon/Icon.vue'
import type { MenuItem } from '../Menu/Menu.vue'
import { useSubmit } from '../submit'
import Textarea from '../Textarea/Textarea.vue'
import SplitButton from './SplitButton.vue'

const message = ref('Our glazier is with you on Thursday between 08:00 and 10:00. Please keep the side entrance free, he comes with the crane.')
const draft = ref('Draft of 16:38')
const sent = ref('')
/** The way decides what follows: when it goes out, and what becomes of the request. */
const way = ref('')
const { submit, busy, done } = useSubmit(() => new Promise((resolve) => setTimeout(resolve, 900)))
function send(says: string) {
  way.value = says
  void submit()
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
watch(done, (shown) => { if (!shown) void settle(way.value) })

/** The same two on the Buttons below, which only show how they look. */
const shown: MenuItem[] = ways.map(({ label, hint }) => ({ label, hint, run: () => {} }))

const closed = ref('')
const reasons: MenuItem[] = [
  { label: 'Close as duplicate', action: 'closeIssue', run: () => { closed.value = 'Closed as duplicate.' } },
  { label: 'Close, will not be done', action: 'closeIssue', run: () => { closed.value = 'Closed, will not be done.' } },
]
</script>

<template>
  <section>
    <h2>Answering a customer, now or in another way</h2>
    <Card class="answer" title="Water under the door of hall 2">
      <Field v-if="!sent" label="To Kulturhaus Kranspeicher"><Textarea v-model="message" name="answer" :rows="3" /></Field>
      <template v-else><p class="message">{{ message }}</p><p class="muted" role="status">{{ sent }}</p></template>
      <template #footer>
        <div class="foot">
          <Button v-if="sent" @click="settle('')">Take it back</Button>
          <template v-else>
            <span class="muted" role="status">{{ draft }}</span>
            <Button variant="ghost" data-action="saveDraft" @click="draft = 'Draft of 16:42'">Save draft</Button>
            <SplitButton :items="ways" menu-label="Other ways to send" data-action="sendAnswer" :loading="busy" :done="done" @click="send('Sent at 16:42.')">Send</SplitButton>
          </template>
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
      <SplitButton :items="shown" menu-label="Other ways to send" loading>Send answer</SplitButton>
      <SplitButton :items="shown" menu-label="Other ways to send" variant="secondary" loading>Send answer</SplitButton>
      <SplitButton :items="shown" menu-label="Other ways to send" done>Send answer</SplitButton>
      <SplitButton :items="shown" menu-label="Other ways to send" disabled reason="The request is with Nora Berg. Take it over first.">Send answer</SplitButton>
      <SplitButton :items="shown" menu-label="Other ways to send" variant="secondary" disabled>Send answer</SplitButton>
    </div>
  </section>
  <section>
    <h2>Three sizes, and the full width of a phone</h2>
    <div class="row">
      <SplitButton v-for="size in (['sm', 'md', 'lg'] as const)" :key="size" :size="size" :items="shown" menu-label="Other ways to send" variant="secondary">Send answer</SplitButton>
    </div>
    <div class="phone"><SplitButton :items="shown" menu-label="Other ways to send" block>Send answer</SplitButton></div>
  </section>
  <section>
    <h2>Somebody who may do it one way only sees a Button</h2>
    <SplitButton :items="[]">Send answer</SplitButton>
  </section>
</template>

<style scoped>
.answer { max-width: 32rem; }
.answer p { margin: 0; }
.message { max-width: 60ch; padding-block-end: var(--ui-space-3); }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: end; gap: var(--ui-space-2); width: 100%; }
.foot > .muted { margin-inline-end: auto; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.phone { max-width: 20rem; margin-block-start: var(--ui-space-4); }
@media (width < 30rem) { .foot > .muted { flex-basis: 100%; } }
</style>
