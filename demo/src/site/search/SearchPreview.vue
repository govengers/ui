<script setup lang="ts">
// Beside the results: what the marked one is, before anybody goes there. A piece is there itself,
// running, in the look of the site. With nothing typed yet it says what the search understands.
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { elsewhere, lookColours, pieces } from 'virtual:catalog'
import { pieces as entries } from 'virtual:pieces'
import type { PaletteCommand } from '../../../../ui/blocks/CommandPalette/palette'
import type { Theme } from '../../../../ui/theme'
import type { Density } from '../../samples/sample'
import { apps, dressOf, looks, theme, titleOf } from '../appearance'
import { aboutOf } from '../apps/about'
import { areaLine } from '../frame/areas'
import LiveView from '../guides/LiveView.vue'
import Preview from '../pieces/Preview.vue'
import type { Entry } from '../pieces/types'

interface Pick { group: string; id: string; label: string; hint?: string | undefined }
const props = defineProps<{ pick: Pick | undefined; command: PaletteCommand | undefined }>()

/** What the marked row stands for, whichever way it was found. */
interface Marked {
  title?: string | undefined
  text?: string | undefined
  words?: readonly string[] | undefined
  /** The piece in the picture. */
  entry?: Entry | undefined
  /** The application in the picture, and what it wears. */
  view?: { app: string; look: string; theme: Theme; density?: Density } | undefined
}

/** The starter application in a look. */
const inLook = (name: string): Marked => ({ title: titleOf(name), text: looks.find((each) => each.preset === name)?.suits, view: { app: 'starter', look: name, theme: theme.value } })

function ofPick({ group, id, label }: Pick): Marked {
  if (group === 'pieces') {
    const piece = pieces.find((each) => each.to === id)
    return { title: piece?.name, text: piece && `${piece.line}.`, words: piece?.intent.slice(0, 5), entry: entries.find((each) => each.preview && `/${each.path}` === id) }
  }
  if (group === 'elsewhere') return { title: `${label} is not in the collection`, text: `Take instead: ${elsewhere.find((each) => each.words.includes(label.toLowerCase()))?.use}.` }
  return inLook(label.toLowerCase())
}

function ofCommand({ id, label, items }: PaletteCommand): Marked {
  const app = apps.find((each) => id === `app:${each.id}`)
  if (app) return { title: app.name, text: aboutOf(app.id).scene, view: { app: app.id, ...dressOf(app) } }
  const look = looks.find((each) => id === each.preset || id === `look/${each.preset}`)
  if (look) return inLook(look.preset)
  return { title: label, text: areaLine(id) ?? `${items ? `${items.map((item) => item.label).join(', ')}. ` : ''}It changes the whole site, the applications too.` }
}

const marked = computed<Marked | undefined>(() => (props.pick ? ofPick(props.pick) : props.command ? ofCommand(props.command) : undefined))

/** The picture follows when the mark rests: going down the list must not build everything on the way. */
const rested = shallowRef(marked.value)
let rests = 0
watch(marked, (now) => {
  clearTimeout(rests)
  rests = window.setTimeout(() => { rested.value = now }, 120)
})
onScopeDispose(() => clearTimeout(rests))
</script>

<template>
  <div class="preview">
    <template v-if="marked">
      <div v-if="marked.entry || marked.view" class="picture">
        <Preview v-if="rested?.entry" :key="rested.entry.path" class="live" :entry="rested.entry" />
        <LiveView v-else-if="rested?.view" :key="rested.view.app" class="live" v-bind="rested.view" :width="1120" :ground="lookColours[rested.view.look]?.ground" />
      </div>
      <h2>{{ marked.title }}</h2>
      <p>{{ marked.text }}</p>
      <p v-if="marked.words?.length" class="words">Also called {{ marked.words.join(', ') }}.</p>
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
