<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from './Button/Button.vue'
import { formatAge, formatDateTime, formatSpan } from './format'
import { now, useNow } from './now'

interface Run { id: number; name: string; where: string; started: Date; ended?: Date; lines?: string }
const ago = (seconds: number) => new Date(now().getTime() - seconds * 1000)
const runs = ref<Run[]>([
  { id: 1, name: 'Bank statements, 3 accounts', where: 'Line 1,204 of about 2,900', started: ago(252) },
  { id: 2, name: 'Stock count, hall B', where: 'Shelf 14 of 62', started: ago(4_317) },
  { id: 3, name: 'Price list Aldermann & Söhne', where: '418 prices, 6 changed', started: ago(271), ended: ago(48) },
  { id: 4, name: 'Reminders for December', where: '11 letters, 1 without an address', started: ago(6_900), ended: ago(5_980) },
  { id: 5, name: 'Backup of the archive', where: '18.4 GB', started: ago(93_000), ended: ago(91_100) },
  { id: 6, name: 'Year-end closing 2025', where: '1,904 entries', started: ago(31 * 86_400 + 700), ended: ago(31 * 86_400) },
])
const running = computed(() => runs.value.filter((run) => !run.ended))
const ended = computed(() => runs.value.filter((run) => run.ended).sort((a, b) => b.ended!.getTime() - a.ended!.getTime()))

const { locale } = useI18n()
const second = useNow('second', () => running.value.length > 0)
const minute = useNow()
const since = (run: Run) => formatSpan(((run.ended ?? second.value).getTime() - run.started.getTime()) / 1000)
</script>

<template>
  <section>
    <h2>What runs, and what ran</h2>
    <ul class="runs">
      <li v-for="run in running" :key="run.id" class="run">
        <span class="name">{{ run.name }}</span>
        <span class="muted">{{ run.where }}</span>
        <span class="time"><strong>{{ since(run) }}</strong></span>
        <Button size="sm" :aria-label="`Stop ${run.name}`" @click="run.ended = now()">Stop</Button>
      </li>
      <li v-for="run in ended" :key="run.id" class="run">
        <span class="name">{{ run.name }}</span>
        <span class="muted">{{ run.where }}</span>
        <span class="time muted">took {{ since(run) }}</span>
        <time class="muted age" :datetime="run.ended!.toISOString()" :title="formatDateTime(run.ended!, locale)">{{ formatAge(run.ended!, locale, minute) }}</time>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.runs { max-width: 52rem; margin: 0; padding: 0; list-style: none; border-block: var(--ui-border-width) solid var(--ui-divider); }
.run { display: grid; grid-template-columns: minmax(0, 1fr) auto 7rem; grid-template-areas: "name time end" "where time end"; align-items: center; column-gap: var(--ui-space-5); padding: var(--ui-space-3) 0; }
.run + .run { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
.name { font-weight: var(--ui-weight-medium); }
.name + .muted { grid-area: where; }
.time { grid-area: time; text-align: end; }
.age, .run > :last-child { grid-area: end; justify-self: end; }
.muted { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 40rem) {
  .run { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "name time" "where end"; row-gap: var(--ui-space-1); }
}
</style>
