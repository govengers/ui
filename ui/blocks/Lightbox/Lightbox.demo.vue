<script setup lang="ts">
import { ref } from 'vue'
import Lightbox, { type LightboxItem } from './Lightbox.vue'
import Button from '../../Button/Button.vue'
import FileTile from '../../FileTile/FileTile.vue'
import PagePaper from '../PageViewer/PagePaper.vue'
import PageViewer from '../PageViewer/PageViewer.vue'
import OfferPage from '@/papers/OfferPage.vue'
import before from '@/pictures/window-before.webp'
import after from '@/pictures/window-after.webp'
import bench from '@/pictures/sash-on-bench.webp'
import sill from '@/pictures/sill-rot.webp'

// What belongs to a job: photographs of the visit, the offer, a drawing.
const facts: Record<string, { by: string; when: string; note: string }> = {
  before: { by: 'Per Akselsen', when: '03.11.2026 08:40', note: 'Street side, before we began. The lower rails are gone on all six.' },
  sill: { by: 'Per Akselsen', when: '03.11.2026 08:52', note: 'Rot under the paint, two fingers deep. The frame behind it is sound.' },
  bench: { by: 'Ida Holm', when: '09.03.2027 14:05', note: 'New rail in larch, scarfed in one to eight.' },
  after: { by: 'Ida Holm', when: '26.03.2027 16:30', note: 'Back in, third coat on.' },
}
const items: LightboxItem[] = [
  { id: 'before', name: 'street-side-before.jpg', src: before, alt: 'An old box window with flaking paint', width: 1200, height: 800, size: 2_914_304, href: before },
  { id: 'sill', name: 'sill-rot.jpg', src: sill, alt: 'Rotten wood under a window sill, opened with a chisel', width: 1200, height: 800, size: 3_402_112, href: sill },
  { id: 'bench', name: 'sash-on-bench.jpg', src: bench, alt: 'A window sash on a workbench with a new lower rail', width: 1200, height: 800, size: 2_650_880, href: bench },
  { id: 'after', name: 'street-side-after.jpg', src: after, alt: 'The same window, repaired and painted', width: 1200, height: 800, size: 2_214_002, href: after },
  { id: 'offer', name: 'Offer 2214.pdf', size: 184_320, type: 'application/pdf', href: '#offer' },
  { id: 'section', name: 'window-section.dwg', size: 812_400, href: '#section' },
]
const shown = ref<string>()

const lost: LightboxItem[] = [{ id: 'lost', name: 'attic.jpg', src: '/not-there.jpg', size: 1_204_000, href: '#attic' }]
const alone = ref<string>()
</script>

<template>
  <div class="demo">
    <section>
      <h2>What belongs to a job</h2>
      <div class="grid">
        <FileTile v-for="item in items" :key="item.id" shape="tile" :name="item.name" :size="item.size" :src="item.src" :data-lightbox="item.id" @open="shown = item.id">
          <template v-if="item.id === 'offer'" #picture><PagePaper thumb class="page"><OfferPage :number="1" /></PagePaper></template>
        </FileTile>
      </div>
      <Lightbox v-model="shown" :items="items" label="Files of job 2214">
        <template #item="{ item }">
          <PageViewer v-if="item.id === 'offer'" :title="item.name" :pages="3" searchable main><template #page="{ number }"><OfferPage :number="number" /></template></PageViewer>
          <div v-else class="none"><FileTile :name="item.name" :size="item.size" :href="item.href" download /></div>
        </template>
        <template #aside="{ item }">
          <div class="facts">
            <template v-if="facts[item.id]">
              <p>{{ facts[item.id]!.note }}</p>
              <p class="quiet">{{ facts[item.id]!.by }}<br>{{ facts[item.id]!.when }}</p>
            </template>
            <p v-else class="quiet">Belongs to job 2214.</p>
            <Button size="sm">Use in the offer</Button>
          </div>
        </template>
      </Lightbox>
    </section>

    <section>
      <h2>One picture, and it did not load</h2>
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
.none { display: grid; place-content: center; block-size: 100%; }
.facts { display: grid; justify-items: start; gap: var(--ui-space-3); }
.quiet { color: var(--ui-muted); }
</style>
