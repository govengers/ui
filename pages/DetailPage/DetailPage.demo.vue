<script setup lang="ts">
import InWorld from '@/fake/InWorld.vue'
import { starter } from '@/fake/starter'
import { provideUndo } from '../../ui/undo'
import DetailPage from './DetailPage.vue'

// An application does this once, in its root.
provideUndo()
</script>

<template>
  <section>
    <h2>Reading up on a customer before the call</h2>
    <div class="frame"><InWorld :world="starter"><DetailPage id="cus-006" /></InWorld></div>
  </section>
  <section>
    <h2>One who is on hold</h2>
    <div class="frame"><InWorld :world="starter"><DetailPage id="cus-069" /></InWorld></div>
  </section>
  <section>
    <h2>One who has not ordered yet</h2>
    <div class="frame"><InWorld :world="starter"><DetailPage id="cus-085" /></InWorld></div>
  </section>
  <section>
    <h2>With <code>pictures</code>, for somebody who knows the place by sight</h2>
    <div class="frame"><InWorld :world="starter"><DetailPage id="cus-002" pictures /></InWorld></div>
  </section>
  <section>
    <h2>While the customer loads</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><DetailPage id="cus-006" /></InWorld></div>
  </section>
  <section>
    <h2>Somebody deleted them</h2>
    <div class="frame"><InWorld :world="starter"><DetailPage id="nobody" /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><DetailPage id="cus-006" /></InWorld></div>
  </section>
</template>

<style scoped>
/* A demo spaces every section of its own; those inside the page keep theirs. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
