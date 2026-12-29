<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import Button from '../Button/Button.vue'
import MarkdownView from '../blocks/Markdown/MarkdownView.vue'
import Citation from './Citation.vue'
import CitationText from './CitationText.vue'
import type { CitationSource } from './citations'

// The handbook of a bakery, asked by a new driver.
const sources: CitationSource[] = [
  { title: 'Incident of van 3', place: 'Jan 11, 2027, reported by Tomasz Wrona', quote: 'Display went from 5 to 11 °C at 06:52 near the ring road. Doors were shut. Back at 6 °C at 07:06.', icon: 'triangle-exclamation-point' },
  { title: 'Handbook for drivers', place: 'Chapter 4.2, cold chain, valid since Oct 1, 2026', quote: 'Filled goods are carried at 7 °C or below. If the display shows more than 7 °C for longer than 20 minutes, the driver calls dispatch and does not deliver filled goods until dispatch agrees. After an incident the display is written down at every stop with filled goods.', icon: 'book' },
  { title: 'Delivery note 88417', place: 'City Hospital, 40 filled rolls', icon: 'file-text' },
]
const answer = `You may deliver again. The cooling was above 7 °C for no more than **14 minutes** [1], and the limit is 20 minutes [2].

The hospital is the only stop this morning with filled goods:

| Stop | Goods | Limit |
| --- | --- | --- |
| City Hospital [3] | 40 filled rolls | 7 °C [2] |
| Café Morgenrot | Bread, rolls | none |

Write down what the display shows at the hospital, as the handbook asks [2].`

// The same answer while it is written: the marks come with their words.
const length = ref(answer.length)
const written = computed(() => answer.slice(0, length.value))
let timer: ReturnType<typeof setInterval> | undefined
function again() {
  clearInterval(timer)
  length.value = 0
  timer = setInterval(() => {
    length.value = Math.min(answer.length, length.value + 7)
    if (length.value === answer.length) clearInterval(timer)
  }, 40)
}
onBeforeUnmount(() => clearInterval(timer))

// Open leads to the document, at the passage.
const documents: Record<string, string[]> = {
  'Incident of van 3': ['Van 3, second round, Jan 11, 2027.', sources[0]!.quote!, 'Load: 40 filled rolls for City Hospital, 110 loaves. The door seal is checked on Thursday.'],
  'Handbook for drivers': ['4.1 Before you leave: the display of the cooling is read and written down.', `4.2 ${sources[1]!.quote!}`, '4.3 On the way: doors stay shut between two stops, also in winter.'],
  'Delivery note 88417': ['City Hospital, kitchen, by 07:30.', '40 filled rolls, 6 trays. Keep at 7 °C or below.', 'Received by: ____'],
}
const opened = ref<CitationSource>()
const paper = useTemplateRef('paper')
/** The words around the passage, and the passage. */
const partsOf = (line: string): string[] => {
  const quote = opened.value?.quote
  const at = quote ? line.indexOf(quote) : -1
  return at < 0 ? [line] : [line.slice(0, at), quote!, line.slice(at + quote!.length)]
}
async function open(source: CitationSource) {
  opened.value = source
  await nextTick()
  paper.value?.focus({ preventScroll: true })
  paper.value?.scrollIntoView({ block: 'nearest' })
}
const law: CitationSource = { title: 'Terms of delivery', place: 'Section 6, as of Jan 1, 2027', quote: 'Complaints about fresh goods are made on the day of delivery, by 12:00.', icon: 'file-text', href: '#terms' }
const gone: CitationSource = { title: 'Price list autumn 2025', icon: 'file-text', quote: 'Wheat roll, from 200 pieces: 0.31 EUR', gone: true }
</script>

<template>
  <section>
    <h2>An answer and what it rests on</h2>
    <div class="beside">
      <div class="answer">
        <CitationText :sources="sources" list @open="open"><MarkdownView :source="written" /></CitationText>
        <p class="under"><Button size="sm" @click="again">Write it again</Button></p>
      </div>
      <article v-if="opened" ref="paper" class="paper" tabindex="-1" :aria-label="opened.title">
        <h3>{{ opened.title }}</h3>
        <p v-for="line in documents[opened.title]" :key="line"><template v-for="(part, nth) in partsOf(line)" :key="nth"><mark v-if="nth === 1">{{ part }}</mark><template v-else>{{ part }}</template></template></p>
      </article>
    </div>
  </section>

  <section>
    <h2>In a text of your own</h2>
    <p class="answer">The café's complaint of 14:20 came too late,<Citation :n="1" :source="law" /> and the price it names is an old one.<Citation :n="2" :source="gone" /></p>
    <div id="terms" class="paper terms" tabindex="-1">
      <h3>Terms of delivery</h3>
      <p>5. Goods are handed over at the kitchen door, against a signature.</p>
      <p>6. {{ law.quote }} Later ones are settled as goodwill.</p>
    </div>
  </section>
</template>

<style scoped>
.answer { max-width: var(--ui-measure); }
.under { margin-block-start: var(--ui-space-4); }
.beside { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-6); }
.beside > .answer { flex: 1 1 24rem; }
.paper { flex: 1 1 18rem; display: grid; gap: var(--ui-space-2); max-width: 26rem; padding: var(--ui-space-4) var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-paper-line); background: var(--ui-paper); color: var(--ui-on-paper); font-size: var(--ui-text-sm); }
.paper:focus:not(:focus-visible) { outline: none; }
.paper mark { background: var(--ui-paper-mark); color: inherit; }
.terms { margin-block-start: var(--ui-space-4); }
</style>
