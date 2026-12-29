<script setup lang="ts">
import { computed, ref } from 'vue'
import Card from '../Card/Card.vue'
import Checkbox from '../Checkbox/Checkbox.vue'
import Table, { type TableColumn } from '../Table/Table.vue'
import ProgressRing from './ProgressRing.vue'

// Who has done the fire safety training of this year: 73 of 90 people. Where most are missing comes first.
const teams = [
  { team: 'Office', done: 9, people: 16 },
  { team: 'Warehouse', done: 19, people: 26 },
  { team: 'Assembly', done: 31, people: 34 },
  { team: 'Workshop', done: 14, people: 14 },
]

const columns: TableColumn[] = [{ key: 'project', label: 'Project' }, { key: 'done', label: 'Tasks done', width: '11rem' }, { key: 'due', label: 'Due', kind: 'date', align: 'end' }]
const projects = [
  { project: 'Move to the new hall', done: 7, tasks: 12, due: 'Jan 30, 2027' },
  { project: 'Price list for spring', done: 18, tasks: 19, due: 'Jan 15, 2027' },
  { project: 'Second loading ramp', done: 0, tasks: 23, due: 'May 28, 2027' },
  { project: 'Stocktaking', done: 31, tasks: 31, due: 'Dec 31, 2026' },
]

const steps = ['Keys handed out', 'Till connected', 'Opening hours at the door', 'Insurance informed', 'Fire extinguishers checked']
const ticked = ref<(string | number)[]>(['Keys handed out', 'Till connected'])
const share = computed(() => ticked.value.length / steps.length)
</script>

<template>
  <section>
    <h2>One share, and where the rest is still to do</h2>
    <Card class="wide" title="Fire safety training 2026">
      <div class="training">
        <ProgressRing size="lg" label="Completed" :value="73 / 90" detail="73 of 90 people, 17 to go" />
        <ul class="teams" role="list">
          <li v-for="team in teams" :key="team.team">{{ team.team }} <ProgressRing size="sm" label="Done" :value="team.done / team.people" :detail="`${team.done} of ${team.people}`" /> <component :is="team.people > team.done ? 'b' : 'span'">{{ team.people - team.done }} to go</component></li>
        </ul>
      </div>
    </Card>
  </section>
  <section>
    <h2>In a table</h2>
    <Table :columns="columns" :rows="projects" row-key="project" caption="Projects and how far they are">
      <template #cell-done="{ row }"><ProgressRing size="sm" label="Tasks done" :value="row.done / row.tasks" :detail="`${row.done} of ${row.tasks} tasks`" /></template>
    </Table>
  </section>
  <section>
    <h2>It follows what is ticked</h2>
    <Card class="slim" title="Before the shop opens">
      <div class="opening">
        <div role="status"><ProgressRing label="Done" :value="share" :detail="ticked.length < steps.length ? `${ticked.length} of ${steps.length}, ${steps.length - ticked.length} to go` : 'Nothing left to do'" /></div>
        <div class="steps"><Checkbox v-for="step in steps" :key="step" v-model="ticked" :value="step" :label="step" /></div>
      </div>
    </Card>
  </section>
  <section>
    <h2>Nothing, almost nothing, almost all, all, a little more than planned</h2>
    <Card>
      <div class="grid">
        <ProgressRing label="Pallets loaded" :value="0" detail="0 of 1,000" />
        <ProgressRing label="Pallets loaded" :value="4 / 1000" detail="4 of 1,000" />
        <ProgressRing label="Pallets loaded" :value="996 / 1000" detail="996 of 1,000" />
        <ProgressRing label="Pallets loaded" :value="1" detail="1,000 of 1,000" />
        <ProgressRing label="Pallets loaded" :value="1.004" detail="1,004 of 1,000" />
      </div>
    </Card>
  </section>
  <section>
    <h2>The ring alone, where a heading names it</h2>
    <div class="cards">
      <Card title="Answered within an hour"><ProgressRing size="lg" show="ring" label="Answered within an hour" :value="0.84" /></Card>
      <Card title="Orders of this year's plan"><ProgressRing size="lg" show="ring" label="Orders of this year's plan" :value="1.004" /></Card>
      <Card title="Shelves counted"><ProgressRing show="ring" label="Shelves counted" :value="0.42" /></Card>
    </div>
  </section>
  <section>
    <h2>Without a value, loading</h2>
    <Card>
      <div class="row">
        <ProgressRing size="lg" label="Answered within an hour" :value="null" missing="No messages in December yet" />
        <ProgressRing size="lg" label="Answered within an hour" :value="null" loading />
      </div>
      <div class="grid">
        <ProgressRing label="Assembly" :value="null" />
        <ProgressRing label="Assembly" :value="null" loading />
        <p><ProgressRing size="sm" label="Tasks done" :value="null" /></p>
        <p><ProgressRing size="sm" label="Tasks done" :value="null" loading /></p>
      </div>
    </Card>
  </section>
</template>

<style scoped>
.wide { max-width: 60rem; }
.slim { max-width: 42rem; }
.training { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-6) var(--ui-space-12); }
.training > * { flex: none; max-width: 100%; }
.teams { display: grid; flex: 0 1 24rem; min-width: min(18rem, 100%); margin: 0; padding: 0; list-style: none; font-size: var(--ui-text-sm); }
.teams li { display: grid; grid-template-columns: minmax(0, 1fr) 6rem 5rem; align-items: center; padding-block: var(--ui-space-2); }
.teams li > :is(b, span:last-child) { text-align: end; font-weight: var(--ui-weight-semibold); }
.teams li > span:last-child { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.teams li + li { border-top: 1px solid var(--ui-border); }
.grid { font-size: var(--ui-text-sm); display: grid; grid-template-columns: repeat(auto-fill, minmax(min(12.5rem, 100%), 1fr)); gap: var(--ui-space-5); }
.opening { display: flex; flex-wrap: wrap; align-items: start; gap: var(--ui-space-5) var(--ui-space-12); }
.steps { display: grid; gap: var(--ui-space-2); }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: var(--ui-grid-gap); }
.row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-5); margin-bottom: var(--ui-space-6); }
</style>
