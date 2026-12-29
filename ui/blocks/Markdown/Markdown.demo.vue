<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef } from 'vue'
import Button from '../../Button/Button.vue'
import { uploads, type FileItem } from '@/fake/api'
import bench from '@/pictures/sash-on-bench.webp'
import sill from '@/pictures/sill-rot.webp'
import DescriptionList from '../../DescriptionList/DescriptionList.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Lightbox from '../Lightbox/Lightbox.vue'
import MarkdownEditor, { type MentionOption } from './MarkdownEditor.vue'
import MarkdownView, { type MarkdownPicture } from './MarkdownView.vue'
import { setTask } from './tasks'

/** Links that lead somewhere: into the sample applications beside this page. */
const apps = `${import.meta.env.BASE_URL}app`

// ---- a note ----
const note = ref(`## Moving the archive to the new building

The van comes on **Tuesday at 07:30**. @leila has the keys, the plan of the shelves is in [the archive](${apps}/documents/desk), the way to the ramp is on [the map](https://www.openstreetmap.org).

- [x] Label the boxes by shelf
- [x] Book the lift for the morning
- [ ] Photograph the maps before they are rolled

> [!IMPORTANT]
> The lift carries 450 kg: one shelf of the map cabinet at a time.

| Room | Boxes | Weight (kg) |
|------|------:|-------:|
| Reading room | 34 | 612 |
| Map cabinet | 9 | 1,148 |
| Cellar | 71 | 1,420 |`)
const people: MentionOption[] = [
  { value: 'leila', label: 'Leila Farhat', hint: 'Archive' },
  { value: 'tom', label: 'Tom Wessels', hint: 'Transport' },
  { value: 'marit', label: 'Marit Haugen', hint: 'Restoration' },
]
const names = Object.fromEntries(people.map(({ value, label }) => [value, label]))

// ---- with pictures ----
const report = `The sill of the north window is soft over a length of 40 cm. The frame above it is sound.

![Rotten wood under the sill, opened with a chisel](${sill})

The new oak went in on Thursday; the sash gets its second coat on the bench.

![The sash on the bench with a new lower rail](${bench})`
const shown = ref<string>()
const pictures = ref<MarkdownPicture[]>([])
function open(id: string, all: MarkdownPicture[]): void {
  pictures.value = all
  shown.value = id
}

// ---- a wide table ----
const wide = `| Date | Amount (EUR) | Status | From | What was agreed | Owner |
|---|---|---|---|---|---|
| Dec 3, 2026 | 1,284.60 | open | Hafenkontor | The second pallet is stored until the lift is repaired, without a charge | Tom Wessels |
| Dec 9, 2026 | 96.00 | paid | Ostwind Logistics | Return of the empty crates | Leila Farhat |
| Dec 18, 2026 | 62.25 | overdue | Hafenkontor | Waiting time of the driver, 45 minutes | Tom Wessels |`

// ---- code ----
const steps = `> [!CAUTION]
> The second step cannot be taken back. Copy the table first.

1. Stop the import, so that nothing is written twice:
   \`\`\`bash
   systemctl stop import.timer
   \`\`\`
2. Take back the last file. The number stands in \`import.log\`:
   \`\`\`sql
   delete from bookings where import_id = 4817 and booked_at >= '2026-12-01' returning id, amount, reference, counterpart;
   \`\`\`
3. Start it again.`

// ---- while it is written ----
const answer = `**Three invoices** are late, together 2,318.40 EUR. The oldest is from [Ostwind Logistics](${apps}/accounting/invoices).

| Invoice | Days late | Amount (EUR) |
|---|---:|---:|
| 2611-0087 | 21 | 1,240.00 |
| 2611-0102 | 14 | 912.40 |
| 2612-0009 | 3 | 166.00 |

I can write the reminders. *Nothing goes out* before you have read them.`
const written = ref(answer)
const writing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
function write(): void {
  clearInterval(timer)
  written.value = ''
  writing.value = true
  timer = setInterval(() => {
    written.value = answer.slice(0, written.value.length + 6)
    if (written.value.length < answer.length) return
    clearInterval(timer)
    writing.value = false
  }, 60)
}
/** What is there stays, up to its last whole paragraph. */
function stop(): void {
  clearInterval(timer)
  written.value = written.value.slice(0, Math.max(0, written.value.lastIndexOf('\n\n')))
  writing.value = false
}
onBeforeUnmount(() => clearInterval(timer))

// ---- from somebody else ----
const foreign = `Please confirm the new account at [https://meine-bank.example](https://login.meine-bank.example.zz9.example/a).

![Our logo](https://tracker.example/pixel.png)

<button onclick="pay()">Pay now</button> and [a script](javascript:alert(1))`

// ---- the editor ----
const comment = ref('The frames for the maps are here, @tom. Two are scratched:\n\n- the large one at the lower edge\n- the round one, on the glass\n')
const reply = ref('')
const answering = useTemplateRef('answering')
/** What is marked in the comment, or all of it. */
function quote(text: string): void {
  const marked = getSelection()?.toString().trim() ?? ''
  void answering.value?.quote(marked !== '' && text.includes(marked) ? marked : text)
}
const sent = ref<string[]>(['I ask for a replacement of the large one. The scratch on the glass can be polished.'])
function send(): void {
  if (reply.value.trim() === '') return
  sent.value.push(reply.value)
  reply.value = ''
}
const mentions = (query: string): MentionOption[] => people.filter(({ value, label }) => `${value} ${label}`.toLowerCase().includes(query.toLowerCase()))
const imageUrl = (file: FileItem): string => file.url ?? ''
</script>

<template>
  <section>
    <h2>A note with tasks and a table</h2>
    <MarkdownView :source="note" :names="names" editable @task="(index, done) => (note = setTask(note, index, done))" />
  </section>
  <section class="narrow">
    <h2>A report whose pictures open</h2>
    <MarkdownView :source="report" enlarge @picture="open" />
    <Lightbox v-model="shown" :items="pictures" label="Pictures of the north window" />
  </section>
  <section>
    <h2>A table with many columns</h2>
    <MarkdownView :source="wide" />
  </section>
  <section>
    <h2>Steps with code to copy</h2>
    <MarkdownView :source="steps" />
  </section>
  <section>
    <h2>An answer while it is written</h2>
    <MarkdownView :source="written" :streaming="writing" />
    <div class="again">
      <Button size="sm" @click="writing ? stop() : write()">{{ writing ? 'Stop' : 'Write the answer again' }}</Button>
      <span role="status">{{ writing ? 'Writing…' : '' }}</span>
    </div>
  </section>
  <section>
    <h2>Text from somebody else</h2>
    <MarkdownView :source="foreign" />
  </section>
  <section class="narrow">
    <h2>A comment with pictures and people</h2>
    <Field label="Comment">
      <MarkdownEditor v-model="comment" name="comment" :upload="uploads.uploadFile" :image-url="imageUrl" :max-size="5 * 1024 * 1024" :mentions="mentions" :names="names" />
    </Field>
  </section>
  <section class="narrow">
    <h2>A reply, sent from the same box</h2>
    <div v-for="(text, index) in sent" :key="index" class="said">
      <MarkdownView :source="text" :names="names" />
      <Button size="sm" variant="ghost" @mousedown.prevent @click="quote(text)"><template #icon><Icon name="quote" /></template>Quote</Button>
    </div>
    <MarkdownEditor ref="answering" v-model="reply" name="reply" size="sm" aria-label="Reply" placeholder="Reply to Tom" :mentions="mentions" :names="names" @submit="send">
      <template #actions><Button size="sm" variant="primary" :disabled="reply.trim() === ''" @click="send">Reply</Button></template>
    </MarkdownEditor>
  </section>
  <section class="narrow">
    <h2>A summary that is too long</h2>
    <Field label="Summary" hint="Printed on the label.">
      <MarkdownEditor model-value="Maps of the **harbour**, 1880 to 1931, rolled, with two frames. Keep dry and away from light." name="summary" size="sm" :limit="60" />
    </Field>
  </section>
  <section class="narrow">
    <h2>A sentence among the facts of a record</h2>
    <DescriptionList stacked :items="[{ key: 'condition', label: 'Condition report', value: 'signed', wide: true }]">
      <template #value-condition><MarkdownView source="Two frames are scratched, the maps are **dry and flat**. *Signed on Dec 14, 2026.*" /></template>
    </DescriptionList>
  </section>
</template>

<style scoped>
.narrow { max-width: 40rem; }
.said { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--ui-space-4); margin-block-end: var(--ui-space-4); }
.again { display: flex; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); color: var(--ui-muted); }
</style>
