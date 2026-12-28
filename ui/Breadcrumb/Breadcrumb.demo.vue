<script setup lang="ts">
import { ref } from 'vue'
import Breadcrumb, { type Crumb } from './Breadcrumb.vue'

const here = { query: {} }
/** Folders of a drawing, seven levels deep. */
const path: Crumb[] = [
  { label: 'Documents', to: here }, { label: 'Buildings', to: here }, { label: 'Hall 3', to: here },
  { label: 'Structural work', to: here }, { label: 'Approvals', to: here }, { label: '2026', to: here },
  { label: 'Fire protection, second floor' },
]
const width = ref(100)
</script>

<template>
  <section>
    <h2>A file seven folders deep: drag the slider</h2>
    <div class="stage">
      <input v-model="width" type="range" min="20" max="100" aria-label="Width of the page" />
      <div class="page" :style="{ width: `${width}%` }">
        <Breadcrumb :items="path" />
        <strong>Fire protection, second floor</strong>
        <p>Approved by Tomasz Wrona on 14.12.2026</p>
      </div>
    </div>
  </section>
  <section>
    <h2>Two levels, and the page itself</h2>
    <Breadcrumb :items="[{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }, { label: 'Order 2612-0148' }]" />
  </section>
  <section>
    <h2>The levels above alone, where the title of the page follows</h2>
    <Breadcrumb :items="[{ label: 'Customers', to: here }, { label: 'Lindqvist Boats', to: here }]" />
  </section>
  <section>
    <h2>A name that is longer than its place</h2>
    <Breadcrumb :items="[{ label: 'Suppliers', to: here }, { label: 'Vereinigte Werkstätten für Schiffsausrüstung Bremerhaven', to: here }, { label: 'Contract' }]" />
  </section>
</template>

<style scoped>
.stage { height: 20rem; padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.stage input { display: block; width: min(100%, 20rem); margin-block-end: var(--ui-space-5); accent-color: var(--ui-accent); }
.page { padding: var(--ui-space-5); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); }
.page strong { display: block; margin-block-start: var(--ui-space-2); font-size: var(--ui-text-xl); }
.page p { margin: var(--ui-space-1) 0 0; color: var(--ui-muted); }
</style>
