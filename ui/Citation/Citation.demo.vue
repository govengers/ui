<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Button from '../Button/Button.vue'
import MarkdownView from '../blocks/Markdown/MarkdownView.vue'
import Citation from './Citation.vue'
import CitationText from './CitationText.vue'
import type { CitationSource } from './citations'

// The handbook of a bakery, asked by a new driver.
const sources: CitationSource[] = [
  { title: 'Incident of van 3', place: '11.01.2027, reported by Tomasz Wrona', quote: 'Display went from 5 to 11 °C at 06:52 near the ring road. Doors were shut. Back at 6 °C at 07:06.', icon: 'triangle-alert' },
  { title: 'Handbook for drivers', place: 'Chapter 4.2, cold chain, valid since 01.10.2026', quote: 'Filled goods are carried at 7 °C or below. If the display shows more than 7 °C for longer than 20 minutes, the driver calls dispatch and does not deliver filled goods until dispatch agrees. After an incident the display is written down at every stop with filled goods.', icon: 'book' },
  { title: 'Delivery note 88417', place: 'City Hospital, 40 filled rolls', icon: 'file-text' },
]
const answer = `You may deliver again. The cooling was above 7 °C for no more than **14 minutes** [1], and the limit is 20 minutes [2].

The hospital is the only stop this morning with filled goods:

| Stop | Goods | Limit |
| --- | --- | --- |
| City Hospital [3] | 40 filled rolls | 7 °C [2] |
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

const opened = ref('')
const law: CitationSource = { title: 'Terms of delivery', place: 'Section 6, as of 01.01.2027', quote: 'Complaints about fresh goods are made on the day of delivery, by 12:00.', icon: 'file-text', href: '#terms' }
const gone: CitationSource = { title: 'Price list autumn 2025', icon: 'file-text', quote: 'Wheat roll, from 200 pieces: 0.31 EUR', gone: true }
</script>

<template>
  <section>
    <h2>An answer and what it rests on</h2>
    <div class="answer">
      <CitationText :sources="sources" list @open="(source) => { opened = source.title }"><MarkdownView :source="written" /></CitationText>
      <p class="under"><Button size="sm" @click="again">Write it again</Button><span role="status">{{ opened ? `Opens ${opened}` : '' }}</span></p>
    </div>
  </section>

  <section>
    <h2>In a text of your own</h2>
    <p class="answer">The café's complaint of 14:20 came too late,<Citation :n="1" :source="law" /> and the price it names is an old one.<Citation :n="2" :source="gone" /></p>
  </section>
</template>

<style scoped>
.answer { max-width: var(--ui-measure); }
.under { display: flex; align-items: center; gap: var(--ui-space-3); margin-block-start: var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
