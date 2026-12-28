<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Avatar from '../Avatar/Avatar.vue'
import Button from '../Button/Button.vue'
import Card from '../Card/Card.vue'
import Skeleton from './Skeleton.vue'

const deliveries = [
  { firm: 'Halvorsen Timber', what: '14 pallets of spruce, gate 2', time: '07:40' },
  { firm: 'Brandt Logistik', what: 'Lifting columns, 10 of 16', time: '09:15' },
  { firm: 'Okafor and Sons', what: 'Powder coat RAL 7016', time: '11:00' },
  { firm: 'Werkstätten Bremerhaven', what: 'Return of 3 frames', time: '14:30' },
]
const loading = ref(true)
const took = ref(1600)
let timer: ReturnType<typeof setTimeout> | undefined
function load(time: number): void {
  clearTimeout(timer)
  took.value = time
  loading.value = true
  timer = setTimeout(() => { loading.value = false }, time)
}
load(1600)
onBeforeUnmount(() => clearTimeout(timer))
/** What the page says to somebody who does not see the list come. */
const said = computed(() => (loading.value ? '' : `${deliveries.length} deliveries`))

const grounds = [
  ['bg', 'The page'], ['surface', 'A card'], ['surface-2', 'A hovered row'], ['sunk', 'A well'], ['raised', 'A menu'],
  ['selected', 'A chosen row'], ['nav', 'The navigation'], ['chrome', 'The top bar'], ['paper', 'A printed page'],
] as const
</script>

<template>
  <section>
    <h2>A page while its data is on the way</h2>
    <div class="page" aria-busy="true">
      <Skeleton shape="figure" />
      <Card title="Deliveries today"><Skeleton shape="row" :count="4" /></Card>
    </div>
  </section>
  <section>
    <h2>From the placeholder to the result</h2>
    <div class="bar">
      <Button size="sm" @click="load(1600)">Load in 1.6 s</Button>
      <Button size="sm" @click="load(250)">Load in 0.25 s</Button>
      <p>{{ took < 400 ? 'Too quick for a placeholder: the list is simply there.' : 'Long enough to be seen: the list fades in over it.' }}</p>
    </div>
    <Card title="Deliveries today" class="narrow">
      <Skeleton :loading="loading" shape="row" :count="4">
        <ul class="deliveries">
          <li v-for="each in deliveries" :key="each.firm">
            <Avatar :name="each.firm" />
            <span><strong>{{ each.firm }}</strong><small>{{ each.what }}</small></span>
            <time>{{ each.time }}</time>
          </li>
        </ul>
      </Skeleton>
      <span class="ui-visually-hidden" role="status">{{ said }}</span>
    </Card>
  </section>
  <section>
    <h2>Key figures</h2>
    <Skeleton shape="figure" :count="4" />
  </section>
  <section>
    <h2>Words, as many lines as they will have</h2>
    <div class="words">
      <h3><Skeleton width="14rem" /></h3>
      <Skeleton :lines="4" />
    </div>
  </section>
  <section>
    <h2>Rows with a picture, with a file, and plain</h2>
    <div class="three">
      <Skeleton shape="row" :count="3" />
      <Skeleton shape="row" :count="3" lead="square" />
      <Skeleton shape="row" :count="3" lead="none" :lines="1" />
    </div>
  </section>
  <section>
    <h2>Cards in the grid they will stand in</h2>
    <Skeleton shape="card" :count="3" />
  </section>
  <section>
    <h2>A shape of your own</h2>
    <Skeleton :loading="true">
      <template #shape>
        <div class="contact">
          <Skeleton shape="circle" width="4rem" />
          <div><Skeleton width="11rem" /><Skeleton width="16rem" /></div>
          <Skeleton shape="rect" height="8rem" class="map" />
        </div>
      </template>
    </Skeleton>
  </section>
  <section>
    <h2>On every ground</h2>
    <div class="grounds">
      <div v-for="[ground, place] in grounds" :key="ground" class="ground" :data-ground="ground">{{ place }}<Skeleton :lines="2" /></div>
    </div>
  </section>
</template>

<style scoped>
.page { display: grid; gap: var(--ui-space-6); }
.narrow { max-width: 36rem; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); margin-block-end: var(--ui-space-3); font-size: var(--ui-text-sm); color: var(--ui-muted); }
.deliveries { margin: 0; padding: 0; list-style: none; }
.deliveries li { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-row-py); }
.deliveries span { min-width: 0; }
.deliveries strong { display: block; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
.deliveries small { display: block; color: var(--ui-muted); font-size: var(--ui-text-xs); }
.deliveries time { margin-inline-start: auto; font-size: var(--ui-text-sm); }
.words { display: grid; gap: var(--ui-space-2); max-width: 34rem; }
.words h3 { font-size: var(--ui-text-xl); }
.three { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: var(--ui-space-4) var(--ui-space-8); }
.contact { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-4); max-width: 30rem; }
.map { grid-column: 1 / -1; }
.grounds { display: grid; grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr)); gap: var(--ui-space-3); }
.ground { padding: var(--ui-space-4); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); font-size: var(--ui-text-sm); }
.ground[data-ground="bg"] { background: var(--ui-bg); }
.ground[data-ground="surface"] { background: var(--ui-surface); }
.ground[data-ground="surface-2"] { background: var(--ui-surface-2); }
.ground[data-ground="sunk"] { background: var(--ui-sunk); }
.ground[data-ground="raised"] { background: var(--ui-raised); }
.ground[data-ground="selected"] { background: var(--ui-selected); color: var(--ui-on-selected); }
.ground[data-ground="nav"] { background: var(--ui-nav); color: var(--ui-on-nav); }
.ground[data-ground="chrome"] { background: var(--ui-chrome); color: var(--ui-on-chrome); }
.ground[data-ground="paper"] { background: var(--ui-paper); color: var(--ui-on-paper); }
</style>
