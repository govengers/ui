<script setup lang="ts">
import { ref } from 'vue'
import FileTile from './FileTile.vue'
import Button from '../Button/Button.vue'
import Icon from '../Icon/Icon.vue'
import Menu from '../Menu/Menu.vue'
import after from '@/pictures/window-after.webp'
import bench from '@/pictures/sash-on-bench.webp'
import before from '@/pictures/window-before.webp'
import sill from '@/pictures/sill-rot.webp'

// The papers of one job: a joiner repairs the windows of an old house.
const files = [
  { name: 'street-side-before.jpg', size: 2_914_304, src: before, detail: 'Rosa Lindgaard, 3 March' },
  { name: 'sill-second-floor-left.jpg', size: 3_187_712, src: sill, detail: 'Rosa Lindgaard, 3 March' },
  { name: 'Offer 2214 box windows.pdf', size: 184_320, detail: 'Per Akselsen, 6 March' },
  { name: 'sash-7-new-corner.jpg', size: 2_402_816, src: bench, detail: 'Per Akselsen, 21 March' },
  { name: 'profile-1905-rev-C.dwg', size: 921_600, detail: 'Per Akselsen, 21 March' },
  { name: 'street-side-after.jpg', size: 2_610_176, src: after, detail: 'Rosa Lindgaard, 4 April' },
]
const shown = ref(files[0]!.name)
</script>

<template>
  <section>
    <h2>The files of a job</h2>
    <div class="grid">
      <FileTile v-for="file in files" :key="file.name" shape="tile" :name="file.name" :src="file.src" :detail="file.detail" :current="file.name === shown" @open="shown = file.name" />
    </div>
  </section>

  <section>
    <h2>Files in a message</h2>
    <div class="message">
      <p>The corner is in, the glue needs until Thursday. The profile has the wider rebate you asked for.</p>
      <div class="files">
        <FileTile name="sash-7-new-corner.jpg" :size="2_402_816" :src="bench" @open="() => {}" />
        <FileTile name="profile-1905-rev-C.dwg" :size="921_600" href="#profile-1905-rev-C.dwg" download>
          <template #actions><Button variant="ghost" size="sm" label="Download profile-1905-rev-C.dwg"><template #icon><Icon name="download" /></template></Button></template>
        </FileTile>
      </div>
    </div>
  </section>

  <section>
    <h2>On the way, checked, refused</h2>
    <div class="column">
      <FileTile name="street-side-after.jpg" :size="2_610_176" :src="after" state="sending" :progress="0.62"><template #actions><Button variant="ghost" size="sm" label="Cancel street-side-after.jpg"><template #icon><Icon name="x" /></template></Button></template></FileTile>
      <FileTile name="Measurements all windows, second floor and attic, 2027-03-03.xlsx" :size="48_128" state="sending"><template #actions><Button variant="ghost" size="sm" label="Cancel the measurements"><template #icon><Icon name="x" /></template></Button></template></FileTile>
      <FileTile name="Offer 2214 box windows.pdf" :size="184_320" state="waiting" />
      <FileTile name="Delivery note 8817.pdf" :size="96_256" state="checking" />
      <FileTile name="sill-second-floor-left.jpg" :size="3_187_712" :src="sill" state="done" />
      <FileTile name="walk-through.mov" :size="214_958_080" error="Larger than 25 MB."><template #actions><Button variant="ghost" size="sm" label="Remove walk-through.mov"><template #icon><Icon name="x" /></template></Button></template></FileTile>
    </div>
  </section>

  <section>
    <h2>In a list that has its own lines, with a menu</h2>
    <ul class="list">
      <li v-for="file in files.slice(2, 5)" :key="file.name">
        <FileTile bare v-bind="file" @open="() => {}">
          <template #actions><Menu :label="`Actions for ${file.name}`" :items="[{ label: 'Download', icon: 'download', run: () => {} }, { label: 'Remove', icon: 'trash', danger: true, run: () => {} }]" /></template>
        </FileTile>
      </li>
    </ul>
  </section>

  <section>
    <h2>A picture that is gone, a file without an extension</h2>
    <div class="grid">
      <FileTile shape="tile" name="gone.jpg" src="/no-such-picture.jpg" :size="1_204_224" />
      <FileTile shape="tile" name="README" :size="2_048" />
      <FileTile shape="tile" name="street-side-after.jpg" :size="2_610_176" :src="after" state="sending" :progress="0.3" />
    </div>
  </section>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); gap: var(--ui-space-5) var(--ui-space-4); max-width: 46rem; }
.message { display: grid; gap: var(--ui-space-3); max-width: 38rem; }
.files { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: var(--ui-space-2); }
.column { display: grid; gap: var(--ui-space-2); max-width: 30rem; }
.list { max-width: 36rem; margin: 0; padding: 0; list-style: none; }
.list > li + li { border-top: var(--ui-border-width) solid var(--ui-divider); }
</style>
