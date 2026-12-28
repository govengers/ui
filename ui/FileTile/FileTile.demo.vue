<script setup lang="ts">
import { computed, ref } from 'vue'
import FileFace from './FileFace.vue'
import FileTile from './FileTile.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Menu, { type MenuEntry } from '../Menu/Menu.vue'
import { offerFile, profileFile } from '@/papers/files'
import after from '@/pictures/window-after.webp'
import bench from '@/pictures/sash-on-bench.webp'
import before from '@/pictures/window-before.webp'
import sill from '@/pictures/sill-rot.webp'

// The papers of one job: a joiner repairs the windows of an old house.
const files = [
  { name: 'street-side-before.jpg', size: 2_914_304, src: before, detail: 'Per Akselsen, 3 November', alt: 'An old box window with flaking paint' },
  { name: 'sill-second-floor-left.jpg', size: 3_187_712, src: sill, detail: 'Per Akselsen, 3 November', alt: 'Rotten wood under a window sill' },
  { ...offerFile, detail: 'Per Akselsen, 16 November' },
  { name: 'sash-7-new-corner.jpg', size: 2_402_816, src: bench, detail: 'Ida Holm, 9 March', alt: 'A window sash on a workbench with a new lower rail' },
  { ...profileFile, detail: 'Per Akselsen, 20 November' },
  { name: 'street-side-after.jpg', size: 2_610_176, src: after, detail: 'Ida Holm, 26 March', alt: 'The same window, repaired and painted' },
]
const name = ref(files[0]!.name)
const shown = computed(() => files.find((file) => file.name === name.value)!)

// What a server would tell about files on their way, one row each.
const way = ref([
  { name: 'street-side-after.jpg', size: 2_610_176, src: after, state: 'sending', progress: 0.62 },
  { name: 'Measurements all windows, second floor and attic, 2026-11-03.xlsx', size: 48_128, state: 'sending' },
  { name: 'Offer 2214 box windows.pdf', size: 37_662, state: 'waiting' },
  { name: 'Delivery note 8817.pdf', size: 96_256, state: 'checking' },
  { name: 'sill-second-floor-left.jpg', size: 3_187_712, src: sill, state: 'done' },
  { name: 'walk-through.mov', size: 214_958_080, error: 'Larger than 25 MB.' },
] as const)
const drop = (gone: string): void => { way.value = way.value.filter((file) => file.name !== gone) as unknown as typeof way.value }

const papers = ref([files[2]!, files[4]!, files[3]!])
type Paper = (typeof files)[number]
const address = (file: Paper): string => ('href' in file ? file.href : file.src)
const actions = (file: Paper): MenuEntry[] => [
  { label: 'Download', icon: 'download', run: () => Object.assign(document.createElement('a'), { href: address(file), download: file.name }).click() },
  { label: 'Remove', icon: 'trash', danger: true, run: () => { papers.value = papers.value.filter((one) => one !== file) } },
]
</script>

<template>
  <section>
    <h2>Files of a job</h2>
    <div class="job">
      <div class="shown">
        <img v-if="'src' in shown" :src="shown.src" :alt="shown.alt">
        <FileFace v-else :name="shown.name" :size="shown.size" :href="shown.href" />
      </div>
      <div class="grid">
        <FileTile v-for="file in files" :key="file.name" shape="tile" :name="file.name" :src="'src' in file ? file.src : undefined" :detail="file.detail" :current="file.name === name" @open="name = file.name" />
      </div>
    </div>
  </section>

  <section>
    <h2>In a message</h2>
    <div class="message">
      <p>The corner is in, the glue needs until Thursday. The profile has the wider rebate you asked for.</p>
      <div class="files">
        <FileTile name="sash-7-new-corner.jpg" :size="2_402_816" :src="bench" :href="bench" />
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
        <FileTile bare :name="file.name" :src="'src' in file ? file.src : undefined" :detail="file.detail" :href="address(file)">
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
      <FileTile shape="tile" name="street-side-after.jpg" :size="2_610_176" :src="after" state="sending" :progress="0.3" />
    </div>
  </section>
</template>

<style scoped>
.job { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5) var(--ui-space-6); max-width: 68rem; }
.shown { display: grid; place-items: center; aspect-ratio: 3 / 2; border-radius: var(--ui-radius-card); background: var(--ui-sunk); overflow: clip; }
.shown > img { display: block; width: 100%; height: 100%; object-fit: cover; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); align-content: start; gap: var(--ui-space-5) var(--ui-space-4); max-width: 68rem; }
@media (min-width: 60rem) { .job { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.message { display: grid; gap: var(--ui-space-3); max-width: 38rem; }
.files { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-2); }
.list { max-width: 36rem; margin: 0; padding: 0; list-style: none; }
.list > li + li { border-top: var(--ui-border-width) solid var(--ui-divider); }
</style>
