<script setup lang="ts">
import { computed, ref } from 'vue'
import TimeField from './TimeField.vue'
import Field from '../Field/Field.vue'
import { formatSpan } from '../format'

const from = ref<string | null>('08:15')
const to = ref<string | null>('16:45')
const minutes = (time: string | null): number => (time ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : 0)
/** Over six hours at work half an hour is a break. */
const shift = computed(() => {
  if (!from.value || !to.value) return 'Fill in both times'
  const there = (minutes(to.value) - minutes(from.value) + 1440) % 1440
  const pause = there > 360 ? 30 : 0
  return [`${formatSpan((there - pause) * 60)} worked`, pause ? `${pause} min break` : 'no break', minutes(to.value) < minutes(from.value) && 'ends the next day'].filter(Boolean).join(', ')
})
const call = ref<string | null>(null)
</script>

<template>
  <section>
    <h2>The hours of a shift</h2>
    <div class="pair">
      <Field label="Begins"><TimeField v-model="from" name="from" /></Field>
      <Field label="Ends"><TimeField v-model="to" name="to" :after="from" /></Field>
    </div>
    <p class="said">{{ shift }}</p>
  </section>
  <section>
    <h2>A call back</h2>
    <div class="one"><Field label="Call back at" hint="Try 930, 9.30, 14 or 9 pm"><TimeField v-model="call" name="callAt" :step="5" /></Field></div>
  </section>
  <section>
    <h2>Sizes, disabled</h2>
    <div class="row">
      <TimeField v-model="from" size="sm" aria-label="Small" class="narrow" />
      <TimeField v-model="from" aria-label="Medium" class="narrow" />
      <TimeField v-model="from" size="lg" aria-label="Large" class="narrow" />
      <TimeField :model-value="from" disabled aria-label="Disabled" class="narrow" />
    </div>
  </section>
</template>

<style scoped>
/* Under each other where the letters are twice as big: a time is never cut. */
.pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(7rem, 100%), 8rem)); gap: var(--ui-space-4); }
.one { width: min(100%, 14rem); }
.said { margin-block-start: var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.narrow { width: 8rem; }
</style>
