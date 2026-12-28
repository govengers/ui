<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InWorld from '@/fake/InWorld.vue'
import { starter } from '@/fake/starter'
import { provideUndo } from '../../ui/undo'
import ListPage from './ListPage.vue'

// An application does this once, in its root.
provideUndo()

/** Ten rows are enough to see how it works: the size of a page stands in the address like everything else. */
const router = useRouter()
const ready = ref(useRoute().query['size'] !== undefined)
if (!ready.value) void router.replace({ query: { size: '10' } }).then(() => (ready.value = true))
</script>

<template>
  <section>
    <h2>Finding a customer, looking at one, changing several</h2>
    <div class="frame"><InWorld :world="starter"><ListPage v-if="ready" /></InWorld></div>
  </section>
  <section>
    <h2>Adding the very first customer</h2>
    <div class="frame"><InWorld :world="starter" show="empty"><ListPage v-if="ready" /></InWorld></div>
  </section>
  <section>
    <h2>While the customers load</h2>
    <div class="frame"><InWorld :world="starter" show="loading"><ListPage v-if="ready" /></InWorld></div>
  </section>
  <section>
    <h2>When the server does not answer</h2>
    <div class="frame"><InWorld :world="starter" show="error"><ListPage v-if="ready" /></InWorld></div>
  </section>
</template>

<style scoped>
/* A demo spaces every section of its own; those inside the page keep theirs. */
.frame :deep(section) { margin-bottom: 0; }
.frame { background: var(--ui-bg); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
</style>
