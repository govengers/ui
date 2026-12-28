<script setup lang="ts">
import { ref } from 'vue'
import Lightbox, { type LightboxItem } from './Lightbox.vue'
import Button from '../../Button/Button.vue'
import Icon from '../../Icon/Icon.vue'
import FileTile from '../../FileTile/FileTile.vue'
import { offerFile, profileFile } from '@/papers/files'
import PagePaper from '../PageViewer/PagePaper.vue'
import PageViewer from '../PageViewer/PageViewer.vue'
import OfferPage from '@/papers/OfferPage.vue'
import before from '@/pictures/window-before.webp'
import after from '@/pictures/window-after.webp'
import bench from '@/pictures/sash-on-bench.webp'
import sill from '@/pictures/sill-rot.webp'

// What belongs to a job: photographs of the visit, the offer, a drawing.
const facts: Record<string, { by: string; when: string; note: string }> = {
  offer: { by: 'Per Akselsen', when: '16.11.2026 17:20', note: '6,355.79 EUR for six box windows. Valid until 15.01.2027.' },
  section: { by: 'Per Akselsen', when: '20.11.2026 11:05', note: 'The rebate is 2 mm wider than on the old sash.' },
  before: { by: 'Per Akselsen', when: '03.11.2026 08:40', note: 'Street side, before we began. The lower rails are gone on all six.' },
  sill: { by: 'Per Akselsen', when: '03.11.2026 08:52', note: 'Rot under the paint, two fingers deep. The frame behind it is sound.' },
  bench: { by: 'Ida Holm', when: '09.03.2027 14:05', note: 'New rail in larch, scarfed in one to eight.' },
  after: { by: 'Ida Holm', when: '26.03.2027 16:30', note: 'Back in, third coat on.' },
}
const items: LightboxItem[] = [
  { id: 'before', name: 'street-side-before.jpg', src: before, alt: 'An old box window with flaking paint', width: 1200, height: 800, size: 2_914_304, href: before },
  { id: 'sill', name: 'sill-second-floor-left.jpg', src: sill, alt: 'Rotten wood under a window sill, with a folding rule laid against it', width: 1200, height: 800, size: 3_187_712, href: sill },
  { id: 'bench', name: 'sash-7-new-corner.jpg', src: bench, alt: 'A window sash on a workbench with a new lower rail', width: 1200, height: 800, size: 2_402_816, href: bench },
  { id: 'after', name: 'street-side-after.jpg', src: after, alt: 'The same window, repaired and painted', width: 1200, height: 800, size: 2_610_176, href: after },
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
            <Button v-if="item.src" size="sm" @click="use(item.id)"><template v-if="used.includes(item.id)" #icon><Icon name="check" /></template>{{ used.includes(item.id) ? 'Added to the offer' : 'Add to the offer' }}</Button>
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
