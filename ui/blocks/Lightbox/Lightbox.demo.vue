<script setup lang="ts">
import { ref } from 'vue'
import Lightbox, { type LightboxItem } from './Lightbox.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import FileTile from '../../FileTile/FileTile.vue'
import { afterPhoto, beforePhoto, benchPhoto, offerFile, profileFile, sillPhoto } from '@/papers/files'
import PagePaper from '../PageViewer/PagePaper.vue'
import PageViewer from '../PageViewer/PageViewer.vue'
import OfferPage from '@/papers/OfferPage.vue'

// What belongs to a job: photographs of the visit, the offer, a drawing.
const facts: Record<string, { by: string; when: string; note: string }> = {
  offer: { by: 'Per Akselsen', when: 'Nov 16, 2026, 17:20', note: '6,355.79 EUR for six box windows. Valid until Jan 15, 2027.' },
  section: { by: 'Per Akselsen', when: 'Nov 20, 2026, 11:05', note: 'The rebate is 2 mm wider than on the old sash.' },
  before: { by: 'Per Akselsen', when: 'Nov 3, 2026, 08:40', note: 'Street side, before we began. The lower rails are gone on all six.' },
  sill: { by: 'Per Akselsen', when: 'Nov 3, 2026, 08:52', note: 'Rot under the paint, two fingers deep. The frame behind it is sound.' },
  bench: { by: 'Ida Holm', when: 'Mar 9, 2027, 14:05', note: 'New rail in larch, scarfed in one to eight.' },
  after: { by: 'Ida Holm', when: 'Mar 26, 2027, 16:30', note: 'Back in, third coat on.' },
}
const items: LightboxItem[] = [
  { id: 'before', ...beforePhoto },
  { id: 'sill', ...sillPhoto },
  { id: 'bench', ...benchPhoto },
  { id: 'after', ...afterPhoto },
  { id: 'offer', ...offerFile },
  { id: 'section', ...profileFile },
]
const shown = ref<string>()
/** The pictures that go into the offer. */
const used = ref<readonly string[]>([])
const use = (id: string): void => { used.value = used.value.includes(id) ? used.value.filter((one) => one !== id) : [...used.value, id] }

const lost: LightboxItem[] = [{ id: 'lost', name: 'attic.jpg', src: '/not-there.jpg', size: 1_204_000 }]
const alone = ref<string>()
</script>

<template>
  <div class="demo">
    <section>
      <h2>Files of a job</h2>
      <div class="grid">
        <FileTile v-for="item in items" :key="item.id" shape="tile" :name="item.name" :size="item.size" :src="item.src" :data-lightbox="item.id" @open="shown = item.id">
          <template v-if="item.id === 'offer'" #picture><PagePaper thumb class="page"><OfferPage :number="1" /></PagePaper></template>
        </FileTile>
      </div>
      <Lightbox v-model="shown" :items="items" label="Files of job 2214">
        <template #item="{ item }">
          <PageViewer v-if="item.id === 'offer'" :title="item.name" :pages="3" searchable main><template #page="{ number }"><OfferPage :number="number" /></template></PageViewer>
        </template>
        <template #thumb="{ item }"><PagePaper v-if="item.id === 'offer'" thumb><OfferPage :number="1" /></PagePaper></template>
        <template #aside="{ item }">
          <div class="facts">
            <p>{{ facts[item.id]!.note }}</p>
            <p class="quiet">{{ facts[item.id]!.by }}<br>{{ facts[item.id]!.when }}</p>
            <Button v-if="item.src" size="sm" :aria-pressed="used.includes(item.id)" @click="use(item.id)"><template v-if="used.includes(item.id)" #icon><Icon name="check" /></template>Include in the offer</Button>
          </div>
        </template>
      </Lightbox>
    </section>

    <section>
      <h2>A picture that does not load</h2>
      <Button @click="alone = 'lost'">Show the attic</Button>
      <Lightbox v-model="alone" :items="lost" label="Attic" />
    </section>
  </div>
</template>

<style scoped>
.demo { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { margin-block-end: var(--ui-space-4); font-size: var(--ui-text-md); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: var(--ui-space-4); }
.page { align-self: start; inline-size: 62%; margin-block-start: var(--ui-space-4); }
.facts { display: grid; justify-items: start; gap: var(--ui-space-3); }
.quiet { color: var(--ui-muted); }
</style>
