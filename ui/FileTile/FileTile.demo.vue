<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import FileFace from './FileFace.vue'
import FileTile from './FileTile.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import OfferPage from '@/papers/OfferPage.vue'
import PagePaper from '../blocks/PageViewer/PagePaper.vue'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import { rememberFocus } from '../focus'
import { afterPhoto, beforePhoto, benchPhoto, offerFile, profileFile, sillPhoto } from '@/papers/files'

// The papers of one job: a joiner repairs the windows of an old house.
const files = [
  { ...beforePhoto, detail: 'Per Akselsen, 3 November' },
  { ...sillPhoto, detail: 'Per Akselsen, 3 November' },
  { ...offerFile, detail: 'Per Akselsen, 16 November' },
  { ...benchPhoto, detail: 'Ida Holm, 9 March' },
  { ...profileFile, detail: 'Per Akselsen, 20 November' },
  { ...afterPhoto, detail: 'Ida Holm, 26 March' },
]
const name = ref<string>(files[0]!.name)
const shown = computed(() => files.find((file) => file.name === name.value)!)
/** It is beside the list and not where the focus is. */
const told = ref('')
function show(next: string): void {
  name.value = next
  told.value = `Showing ${next}`
}

// What a server would tell about files on their way, one row each.
const way = ref([
  { name: 'street-side-after.jpg', size: 2_610_176, src: afterPhoto.src, state: 'sending', progress: 0.62 },
  { name: 'Measurements all windows, second floor and attic, 2026-11-03.xlsx', size: 48_128, state: 'sending' },
  { name: offerFile.name, size: offerFile.size, state: 'waiting' },
  { name: 'Delivery note 8817.pdf', size: 96_256, state: 'checking' },
  { name: 'sill-second-floor-left.jpg', size: 3_187_712, src: sillPhoto.src, state: 'done' },
  { name: 'walk-through.mov', size: 214_958_080, error: 'Larger than 25 MB. Choose a smaller file.' },
] as const)
async function drop(gone: string): Promise<void> {
  const back = rememberFocus()
  way.value = way.value.filter((file) => file.name !== gone) as unknown as typeof way.value
  await nextTick()
  back()
}

const papers = ref([files[2]!, files[4]!, files[3]!])
type Paper = (typeof files)[number]
const actions = (file: Paper): MenuEntry[] => [
  { label: 'Download', icon: 'download', run: () => Object.assign(document.createElement('a'), { href: file.href, download: file.name }).click() },
  { label: 'Remove', icon: 'trash', danger: true, run: () => { papers.value = papers.value.filter((one) => one !== file) } },
]
</script>

<template>
  <section>
    <h2>Files of a job</h2>
    <div class="job">
      <div class="shown">
        <img v-if="'src' in shown" :src="shown.src" :alt="shown.alt">
        <div v-else-if="shown.name === offerFile.name" class="paper"><PagePaper thumb><OfferPage :number="1" /></PagePaper><Button :href="shown.href" target="_blank" rel="noopener">Open PDF</Button></div>
        <FileFace v-else :name="shown.name" :size="shown.size" :href="shown.href" />
        <p class="ui-visually-hidden" role="status">{{ told }}</p>
      </div>
      <div class="grid">
        <FileTile v-for="file in files" :key="file.name" shape="tile" :name="file.name" :src="'src' in file ? file.src : undefined" :detail="file.detail" :current="file.name === name" @open="show(file.name)">
          <template v-if="file.name === offerFile.name" #picture><PagePaper thumb class="page"><OfferPage :number="1" /></PagePaper></template>
        </FileTile>
      </div>
    </div>
  </section>

  <section>
    <h2>In a message</h2>
    <div class="message">
      <p>The new corner is fitted, and the glue needs until Thursday to cure. The profile has the wider rebate you asked for.</p>
      <div class="files">
        <FileTile :name="benchPhoto.name" :size="benchPhoto.size" :src="benchPhoto.src" :href="benchPhoto.href" />
        <FileTile v-bind="profileFile" download />
      </div>
    </div>
  </section>

  <section>
    <h2>Upload status</h2>
    <ul class="list">
      <li v-for="file in way" :key="file.name">
        <FileTile bare v-bind="file">
          <template v-if="!('state' in file) || file.state === 'sending'" #actions>
            <Button variant="ghost" size="sm" :label="'state' in file ? `Cancel ${file.name}` : `Remove ${file.name}`" @click="drop(file.name)"><template #icon><Icon name="x" /></template></Button>
          </template>
        </FileTile>
      </li>
    </ul>
  </section>

  <section>
    <h2>In a list, with a menu</h2>
    <ul class="list">
      <li v-for="file in papers" :key="file.name">
        <FileTile bare :name="file.name" :src="'src' in file ? file.src : undefined" :detail="file.detail" :href="file.href">
          <template #actions><Menu :label="`Actions for ${file.name}`" :items="actions(file)" /></template>
        </FileTile>
      </li>
    </ul>
  </section>

  <section>
    <h2>Missing picture, no extension, uploading</h2>
    <div class="grid">
      <FileTile shape="tile" name="gone.jpg" src="/no-such-picture.jpg" :size="1_204_224" />
      <FileTile shape="tile" name="README" :size="2_048" />
      <FileTile shape="tile" name="street-side-after.jpg" :size="2_610_176" :src="afterPhoto.src" state="sending" :progress="0.3">
        <template #actions><Button variant="ghost" size="sm" label="Cancel street-side-after.jpg"><template #icon><Icon name="x" /></template></Button></template>
      </FileTile>
    </div>
  </section>
</template>

<style scoped>
.job { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5) var(--ui-space-6); max-width: 68rem; }
/* One height for every kind of file: the tiles under it stay under the finger that chooses the next one. */
.shown { position: relative; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; aspect-ratio: 3 / 2; inline-size: 100%; min-block-size: 18rem; padding: var(--ui-space-4); border-radius: var(--ui-radius-card); background: var(--ui-sunk); overflow: clip; }
.shown:has(> img) { padding: 0; }
.shown > img { display: block; width: 100%; height: 100%; object-fit: contain; }
.paper { display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); justify-items: center; gap: var(--ui-space-4); block-size: 100%; min-block-size: 0; }
/* As high as there is room, and as wide as paper then is. */
.paper > :first-child { block-size: 100%; inline-size: auto; }
.page { align-self: start; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); align-content: start; gap: var(--ui-space-5) var(--ui-space-4); max-width: 68rem; }
@media (min-width: 60rem) { .job { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.message { display: grid; gap: var(--ui-space-3); max-width: 38rem; }
.files { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-2); }
.list { max-width: 36rem; margin: 0; padding: 0; list-style: none; }
.list > li + li { border-top: var(--ui-border-width) solid var(--ui-divider); }
</style>
