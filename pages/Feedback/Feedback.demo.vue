<script setup lang="ts">
import InWorld from '@/fake/InWorld.vue'
import type { Shown, Tables } from '@/fake/data'
import type { FakeEngine } from '@/fake/engine'
import { starter } from '@/fake/starter'
import { provideUndo } from '../../ui/undo'
import Feedback from './Feedback.vue'

// An application does this once, in its root.
provideUndo()

/** Everything that was new has been decided. */
function worked({ store }: FakeEngine<Tables, Shown>): void {
  for (const { id } of store.tables.feedback.filter(({ status }) => status === 'new')) store.update('feedback', id, { status: 'done', doneIn: '2.4.2' })
}
</script>

<template>
  <section>
    <h2>Working through what people sent</h2>
    <div class="frame"><InWorld :world="starter"><Feedback /></InWorld></div>
  </section>
  <section>
    <h2>Everything has been looked at</h2>
    <div class="frame"><InWorld :world="starter" :change="worked"><Feedback /></InWorld></div>
  </section>
  <section>
    <h2>Before anybody has written</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><Feedback /></InWorld></div>
  </section>
  <section>
    <h2>While it loads</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><Feedback /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><Feedback /></InWorld></div>
  </section>
</template>

<style scoped>
/* A demo spaces every section of its own; those inside the page keep theirs. The page is as high as what it stands in. */
.frame :deep(section) { margin-bottom: 0; }
/* It holds what is fixed, like a screen: on a phone the open report covers this one, not those below it. */
.frame { transform: translateZ(0); block-size: min(46rem, 90dvh); background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
