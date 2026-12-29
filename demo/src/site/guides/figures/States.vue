<script setup lang="ts">
// The states every page has to show, on the running list. A state is a document of its own: the one before stays until the
// next one stands, or the first thing to be seen after every press would be an empty box.
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { Showing } from '../../../samples/sample'
import SegmentedControl from '../../../../../ui/SegmentedControl/SegmentedControl.vue'
import View from './View.vue'

const states: readonly { value: Showing; label: string; say: string }[] = [
  { value: 'normal', label: 'As it is', say: 'Rows from the server, live.' },
  { value: 'loading', label: 'Loading', say: 'Nothing for a moment, then rows in the shape of the result.' },
  { value: 'error', label: 'Failed', say: 'A sentence where the rows would be, and a way to try again. It never looks empty.' },
  { value: 'empty', label: 'Empty', say: 'A first run: what will stand here and the one next step.' },
  { value: 'offline', label: 'Offline', say: 'The last rows stay on the screen, a notice says that they are old.' },
]
const route = useRoute()
const router = useRouter()
/** In the address, so that a link shows the state somebody means. */
const show = computed<Showing>({
  get: () => states.find(({ value }) => value === route.query['state'])?.value ?? 'normal',
  set: (state) => void router.replace({ query: { ...route.query, state: state === 'normal' ? undefined : state }, hash: route.hash }),
})
/** The one that is seen. */
const seen = ref(show.value)
</script>

<template>
  <figure>
    <div class="tools"><SegmentedControl v-model="show" label="State of the list" :options="states" /><p role="status">{{ states.find(({ value }) => value === show)?.say }}</p></div>
    <div class="frames">
      <View v-for="state in new Set([seen, show])" :key="state" path="/customers?recipe=ListPage" title="The list of customers" :show="state" :over="state !== seen" :inert="state !== show || undefined" @settled="seen = show" />
    </div>
  </figure>
</template>

<style scoped>
figure { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); margin: 0; }
.frames { display: grid; & > * { grid-area: 1 / 1; min-width: 0; } }
.tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.tools > :first-child { max-width: 100%; overflow-x: auto; }
p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
