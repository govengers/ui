<script setup lang="ts">
import { nextTick, reactive, ref } from 'vue'
import PagePaper from './PagePaper.vue'
import PageViewer from './PageViewer.vue'
import { useMarkLink, type PageMark } from './pages'
import Banner from '../../Banner/Banner.vue'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Input from '../../Input/Input.vue'
import SegmentedControl from '../../SegmentedControl/SegmentedControl.vue'
import Textarea from '../../Textarea/Textarea.vue'
import { offerFile, profileFile } from '@/papers/files'
import OfferPage from '@/papers/OfferPage.vue'
import OfferText from '@/papers/OfferText.vue'
import note88041 from '@/pictures/delivery-note.webp'
import { money, net, offer, total, vat } from '@/papers/offer'

// The clerk checks what was read from an offer: each field knows its place on the page.
const link = useMarkLink()
const read = reactive({ number: offer.number as string, date: offer.date as string, until: offer.until as string, net: money(net), vat: money(vat), total: money(total), deposit: 'A third', terms: '14 days', start: offer.start as string })
const fields = [
  { id: 'number', label: 'Offer' }, { id: 'date', label: 'Date' }, { id: 'until', label: 'Valid until' }, { id: 'net', label: 'Net, EUR' },
  { id: 'vat', label: 'Value added tax, EUR' }, { id: 'total', label: 'Total, EUR' }, { id: 'start', label: 'Begins on' }, { id: 'deposit', label: 'Due once the scaffold is up' }, { id: 'terms', label: 'Balance due within' },
] as const
const places: PageMark[] = fields.map(({ id, label }) => ({ id, label }))

// A scan: the places come from whoever read it. The hand of the driver says something else than the print.
const scan = useMarkLink()
const found: (PageMark & { value: string })[] = [
  { id: 'note', label: 'Delivery note', value: '88041', page: 1, box: { x: 0.849, y: 0.156, width: 0.053, height: 0.015 } },
  { id: 'day', label: 'Date', value: '24.02.2027', page: 1, box: { x: 0.807, y: 0.178, width: 0.095, height: 0.015 } },
  { id: 'order', label: 'Your order', value: '2214', page: 1, box: { x: 0.86, y: 0.2, width: 0.042, height: 0.015 } },
  { id: 'panes', label: 'Panes, printed', value: '24', page: 1, box: { x: 0.877, y: 0.357, width: 0.021, height: 0.015 } },
  { id: 'hand', label: 'Panes, by hand', value: '22, 2 broken', page: 1, box: { x: 0.592, y: 0.49, width: 0.282, height: 0.041 } },
]

// The server that does not answer: it is asked again, and still does not.
const again = ref(false)
function retry(): void {
  again.value = true
  setTimeout(() => { again.value = false }, 1500)
}

// Two versions of one paper: the viewer stays at the place one compares, for it is the same `doc`.
const version = ref<'3' | '4'>('3')

// Notes that people put on a page, and what they wrote beside it.
const notes = ref<PageMark[]>([
  { id: 'n1', label: 'Ask whether the pulleys are kept', page: 1, at: { x: 0.43, y: 0.48 } },
  { id: 'n2', label: 'Net is right, checked by Per', page: 1, at: { x: 0.945, y: 0.574 }, done: true },
])
const placing = ref(false)
const noteLink = useMarkLink()
/** The one somebody has just put down: it is on the page, and its words are still to come. */
const fresh = ref<string>()
const words = ref('')
/** One draft at a time: whoever asks for another note goes on with the one that is begun. */
function begin(): void {
  if (fresh.value) return document.querySelector<HTMLElement>('[name=note]')?.focus()
  placing.value = !placing.value
}
async function put(at: { page: number; x: number; y: number }): Promise<void> {
  const id = `n${notes.value.length + 1}`
  notes.value = [...notes.value, { id, label: 'New note', page: at.page, at: { x: at.x, y: at.y } }]
  fresh.value = id
  words.value = ''
  await nextTick()
  const field = document.querySelector<HTMLElement>('[name=note]')
  field?.focus()
  // With its Save, however long the list has become.
  field?.closest('form')?.scrollIntoView({ block: 'nearest' })
}
/** Enter saves, for a note is one sentence; not the one that takes a word an input method offers. */
function enter(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  void write()
}
function discard(): void {
  words.value = ''
  void write()
}
async function write(): Promise<void> {
  const [label, id] = [words.value.trim(), fresh.value]
  notes.value = notes.value.flatMap((note) => (note.id !== fresh.value ? [note] : label ? [{ ...note, label }] : []))
  fresh.value = undefined
  await nextTick()
  // The field is gone: on to the note it became, or to where one begins.
  document.querySelector<HTMLElement>(label ? `[data-mark-of="${id}"] button` : '.demo [data-note]')?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="demo">
    <section>
      <h2>Check an offer</h2>
      <div class="check">
        <PageViewer class="check__paper" title="Offer 2214" doc="offer-4" :pages="3" :marks="places" :link="link" searchable>
          <template #page="{ number }"><OfferPage :number="number" /></template>
          <template #tools><Button size="sm" variant="ghost" label="Download" :href="offerFile.href" :download="offerFile.name"><template #icon><Icon name="download" /></template></Button></template>
        </PageViewer>
        <form class="check__fields" @submit.prevent>
          <Field v-for="field in fields" :key="field.id" :label="field.label" v-bind="link.of(field.id)"><Input v-model="read[field.id]" :name="field.id" /></Field>
        </form>
      </div>
    </section>

    <section>
      <h2>Check a delivery note</h2>
      <div class="check">
        <PageViewer class="check__paper" title="Delivery note 88041" :pages="[{ src: note88041, width: 794, height: 1123, alt: 'Delivery note 88041 of Ryborg Glass, 24.02.2027: 24 panes, struck out by hand, 22 delivered, 2 broken' }]" :marks="found" :link="scan" />
        <ul class="facts">
          <li v-for="fact in found" :key="fact.id" v-bind="scan.of(fact.id)">
            <button type="button" @click="scan.show(fact.id)"><span>{{ fact.label }}</span><strong>{{ fact.value }}</strong></button>
          </li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Notes on a page</h2>
      <div class="check">
        <PageViewer v-model:placing="placing" class="check__paper" title="Offer 2214 with notes" :pages="3" :marks="notes" :link="noteLink" thumbnails="menu" @place="put">
          <template #page="{ number }"><OfferPage :number="number" /></template>
          <template #tools><Button size="sm" variant="ghost" data-note :aria-pressed="placing" @click="begin"><template #icon><Icon name="message-square" /></template>Note</Button></template>
        </PageViewer>
        <ol class="facts">
          <li v-for="(note, index) in notes" :key="note.id" v-bind="noteLink.of(note.id)">
            <form v-if="note.id === fresh" class="write" @submit.prevent="write">
              <Textarea v-model="words" name="note" :rows="2" :aria-label="`Note ${index + 1}`" @keydown.enter.exact="enter" />
              <div class="write__do"><Button size="sm" type="submit">Save</Button><Button size="sm" variant="ghost" @click="discard">Discard</Button></div>
            </form>
            <button v-else type="button" @click="noteLink.show(note.id)"><span>Note {{ index + 1 }}{{ note.done ? ', settled' : '' }}</span>{{ note.label }}</button>
          </li>
        </ol>
      </div>
    </section>

    <section>
      <h2>Compare versions, read as text</h2>
      <SegmentedControl v-model="version" class="switch" label="Version" size="sm" :options="[{ value: '3', label: 'Version 3' }, { value: '4', label: 'Version 4' }]" />
      <PageViewer class="paper" :title="`Offer 2214, version ${version}`" doc="offer-2214" :pages="3" searchable>
        <template v-if="version === '3'" #lead><Banner variant="info" live="off">Version 3 of 4, not the current one.</Banner></template>
        <template #page="{ number }"><OfferPage :number="number" :earlier="version === '3'" /></template>
        <template #text><OfferText :earlier="version === '3'" /></template>
      </PageViewer>
    </section>

    <section>
      <h2>Loading, failed, no preview</h2>
      <div class="states">
        <PageViewer title="Offer 2214" :pages="3" loading />
        <PageViewer title="Offer 2214" :pages="3" error="The document server did not answer." :loading="again" :on-retry="retry" />
        <PageViewer title="Window section" :pages="0" :file="profileFile" />
      </div>
    </section>

    <section>
      <h2>Thumbnails</h2>
      <ul class="shelf">
        <li v-for="number in 3" :key="number"><PagePaper thumb><OfferPage :number="number" /></PagePaper></li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
.check { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr) 16rem; block-size: 46rem; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
.check__fields { display: grid; align-content: start; gap: var(--ui-space-3); padding: var(--ui-space-4); border-inline-start: 1px solid var(--ui-border); overflow: auto; background: var(--ui-surface); }
.facts { display: grid; align-content: start; gap: var(--ui-space-2); margin: 0; padding: var(--ui-space-4); border-inline-start: 1px solid var(--ui-border); list-style: none; overflow: auto; background: var(--ui-surface); }
.facts > li > button { appearance: none; display: grid; gap: var(--ui-space-1); inline-size: 100%; padding: var(--ui-space-1); border: 0; border-radius: var(--ui-radius-control); background: none; color: inherit; font: inherit; font-size: var(--ui-text-sm); text-align: start; cursor: pointer; }
.facts > li > button > span { color: var(--ui-muted); }
.paper { block-size: 40rem; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); }
.write__do { display: flex; gap: var(--ui-space-2); }
.write { display: grid; justify-items: start; gap: var(--ui-space-2); }
.switch { margin-block-end: var(--ui-space-3); }
.states { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: var(--ui-space-4); }
.states > * { block-size: 24rem; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-card); }
.shelf { display: flex; gap: var(--ui-space-4); margin: 0; padding: 0; list-style: none; }
.shelf > li { inline-size: 7rem; }
/* On a phone the paper stays at the top while the fields pass under it, and none of them ends up behind it. */
@media (max-width: 48rem) {
  .check { --paper: 42dvh; grid-template: auto / minmax(0, 1fr); block-size: auto; }
  .facts { overflow: visible; }
  .check__paper { position: sticky; inset-block-start: 0; z-index: 1; block-size: var(--paper); border-block-end: 1px solid var(--ui-border); border-radius: 0; }
  .check > :last-child * { scroll-margin-block: calc(var(--paper) + var(--ui-space-4)) var(--ui-space-4); }
  .check__fields, .facts { border-inline-start: 0; border-block-start: 1px solid var(--ui-border); }
}
/* On paper the page lets go of its height, and what stands beside the document stays away. */
@media print {
  .check, .paper { display: block; block-size: auto; border: 0; overflow: visible; }
  .check__fields, .facts { display: none; }
}
</style>
