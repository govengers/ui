<script setup lang="ts">
// Payments that come in, for the picture beside the list of guides: a new row drops in, the others make
// room. Four of them, then it stands: nothing on the page goes on moving beside a text.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTravel } from '../travel'

const payments = [
  { name: 'Hotel Seeblick', sum: '€4,812.60', day: '14.01.' }, { name: 'Café Morgenrot', sum: '€1,208.15', day: '14.01.' }, { name: 'Bäckerei Lindner', sum: '€640.00', day: '13.01.' }, { name: 'Kantine Nordkai', sum: '€2,975.40', day: '13.01.' },
  { name: 'Weinhaus Pregl', sum: '€318.90', day: '12.01.' }, { name: 'Hostel Gleis 4', sum: '€246.30', day: '12.01.' }, { name: 'Bar Centrale', sum: '€483.00', day: '11.01.' }, { name: 'Klinikum Auental', sum: '€3,580.00', day: '11.01.' },
]
const come = ref(0)
const rows = computed(() => payments.slice(4 - come.value, 8 - come.value))
let timer: ReturnType<typeof setInterval> | undefined
const travel = useTravel()
onMounted(() => { timer = setInterval(() => { come.value += 1; if (come.value === 4) clearInterval(timer) }, 1100) })
// Who asked for less motion, also in the middle of it, sees them as they stand after it.
watch(travel, (far) => { if (far === 0) { clearInterval(timer); come.value = 4 } })
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <TransitionGroup tag="ol" name="ui-list" class="payments" @before-leave="(row) => row.setAttribute('inert', '')">
    <li v-for="row in rows" :key="row.name"><span>{{ row.day }}</span><strong>{{ row.name }}</strong><span class="sum">{{ row.sum }}</span></li>
  </TransitionGroup>
</template>

<style scoped>
.payments { position: relative; justify-self: center; width: min(26rem, 100%); margin: 0; padding: 0; list-style: none; }
li { display: grid; grid-template-columns: 4rem minmax(0, 1fr) auto; gap: var(--ui-space-3); width: 100%; padding-block: var(--ui-space-4); border-block-end: var(--ui-border-width) solid var(--ui-divider); }
span { color: var(--ui-muted); }
strong { font-weight: var(--ui-weight-medium); }
.sum { color: var(--ui-ink); font-family: var(--ui-font-figures); }
</style>
