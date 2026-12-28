<script setup lang="ts">
// Beside the results: what the marked one is, before anybody goes there. A piece is there itself,
// running, in the look of the site. With nothing typed yet it says what the search understands.
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { elsewhere, lookColours, pieces } from 'virtual:catalog'
import { pieces as entries } from 'virtual:pieces'
import { apps, dressOf, looks, theme, titleOf } from '../appearance'
import { aboutOf } from '../apps/about'
import LiveView from '../guides/LiveView.vue'
import Preview from '../pieces/Preview.vue'

type Pick = { group: string; id: string; label: string; hint?: string | undefined }
const props = defineProps<{ pick: Pick | undefined }>()

const pieceOf = (pick: Pick | undefined) => (pick?.group === 'pieces' ? pieces.find((each) => each.to === pick.id) : undefined)
const lookOf = (pick: Pick | undefined) => (pick?.group === 'looks' ? looks.find((each) => titleOf(each.preset) === pick.label) : undefined)
const appOf = (pick: Pick | undefined) => (pick?.group === 'apps' ? apps.find((each) => each.id === pick.id) : undefined)
const entryOf = (pick: Pick | undefined) => (pick?.group === 'pieces' ? entries.find((each) => each.preview && `/${each.path}` === pick.id) : undefined)

const piece = computed(() => pieceOf(props.pick))
const instead = computed(() => (props.pick?.group === 'elsewhere' ? elsewhere.find((each) => each.words.includes(props.pick!.label.toLowerCase())) : undefined))
const look = computed(() => lookOf(props.pick))
const app = computed(() => appOf(props.pick))
const pictured = computed(() => Boolean(entryOf(props.pick) ?? look.value ?? app.value))

/** The picture follows when the mark rests: going down the list must not build everything on the way. */
const rested = shallowRef(props.pick)
let rests = 0
watch(() => props.pick, (now) => {
  clearTimeout(rests)
  rests = window.setTimeout(() => { rested.value = now }, 120)
})
onScopeDispose(() => clearTimeout(rests))
const entry = computed(() => entryOf(rested.value))
/** An application in its own look, or the starter application in the look that is marked. */
const view = computed(() => {
  const [wearing, running] = [lookOf(rested.value), appOf(rested.value)]
  if (running) return { app: running.id, ...dressOf(running) }
  return wearing ? { app: 'starter', look: wearing.preset, theme: theme.value } : undefined
})
</script>

<template>
  <div class="preview">
    <div v-if="pictured" class="picture">
      <Preview v-if="entry" :key="entry.path" class="live" :entry="entry" />
      <LiveView v-else-if="view" :key="view.app" class="live" v-bind="view" :width="1120" :ground="lookColours[view.look]?.ground" />
    </div>
    <template v-if="piece">
      <h2>{{ piece.name }}</h2>
      <p>{{ piece.line }}.</p>
      <p v-if="piece.intent.length > 0" class="words">Also called {{ piece.intent.slice(0, 5).join(', ') }}.</p>
    </template>
    <template v-else-if="instead">
      <h2>{{ pick!.label }} is not in the collection</h2>
      <p>Take instead: {{ instead.use }}.</p>
    </template>
    <template v-else-if="look">
      <h2>{{ titleOf(look.preset) }}</h2>
      <p>{{ look.suits }}</p>
    </template>
    <template v-else-if="app">
      <h2>{{ app.name }}</h2>
      <p>{{ aboutOf(app.id).scene }}</p>
    </template>
    <p v-else class="words">Names from other libraries work too: "side panel" finds Sheet, "kpi" finds StatusTile.</p>
  </div>
</template>

<style scoped>
.preview { display: flex; flex-direction: column; gap: var(--ui-space-2); height: 100%; padding: var(--ui-space-6); }
h2 { font-size: var(--ui-text-lg); }
p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.picture { height: 15rem; margin-block-end: var(--ui-space-3); overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-bg); }
.live { height: 100%; }
.words { color: var(--ui-muted); }
</style>
