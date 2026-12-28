<script setup lang="ts">
// Beside the results: what the marked one is, before anybody goes there. A piece is there itself,
// running, in the look of the site. While nothing is marked it shows which words the search knows.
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
import { findPieces } from './find'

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

/** Words of other libraries, and what each finds here: asked from the search itself, so it is true. */
const known = ['side panel', 'kanban', 'kpi', 'snackbar', 'accordion', 'autocomplete', 'date range', 'sso'].flatMap((word) => {
  const [best] = findPieces(pieces.filter((piece) => piece.group !== 'Patterns'), word, 1)
  return best ? [{ word, name: best.thing.name }] : []
})

/** The starter application in a look. */
const inLook = (name: string): Marked => ({ title: titleOf(name), text: looks.find((each) => each.preset === name)?.suits, view: { app: 'starter', look: name, theme: theme.value } })

function ofPick({ group, id, label, hint }: Pick): Marked {
  const piece = pieces.find((each) => each.to === id)
  if (piece) return { title: piece.name, text: group === 'elsewhere' && hint ? `${hint}.` : `${piece.line}.`, words: piece.intent.slice(0, 5), entry: entries.find((each) => each.preview && `/${each.path}` === id) }
  if (group === 'elsewhere') return { title: `${label} is not in the collection`, text: `${elsewhere.some((each) => each.use.startsWith('none') && each.words.includes(label.toLowerCase())) ? 'It is made for business applications' : hint}.` }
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
      <!-- Wide pieces in the width they have here, at full size: a table in its narrow form can be read, a wide one made small cannot. -->
      <div v-if="marked.entry || marked.view" class="picture" :data-framed="marked.view ? '' : undefined">
        <Preview v-if="rested?.entry" :key="rested.entry.path" class="live" :entry="rested.entry" :width="rested.entry.wide && rested.entry.tier !== 'page' ? 390 : undefined" />
        <LiveView v-else-if="rested?.view" :key="rested.view.app" class="live" v-bind="rested.view" :width="1120" :ground="lookColours[rested.view.look]?.ground" />
      </div>
      <h2>{{ marked.title }}</h2>
      <p>{{ marked.text }}</p>
      <p v-if="marked.words?.length" class="words">Also called {{ marked.words.join(', ') }}.</p>
    </template>
    <template v-else>
      <h2>Your own words will do</h2>
      <dl><div v-for="{ word, name } in known" :key="word"><dt>{{ word }}</dt><dd>{{ name }}</dd></div></dl>
    </template>
  </div>
</template>

<style scoped>
.preview { display: flex; flex-direction: column; gap: var(--ui-space-2); height: 100%; padding: var(--ui-space-6); }
h2 { font-size: var(--ui-text-lg); }
p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
.picture { flex: none; height: 17rem; margin-block-end: var(--ui-space-3); overflow: hidden; border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-bg); }
/* An application has a page of its own, with an edge; a piece stands on the ground it is made for. */
.picture[data-framed] { border: var(--ui-border-width) solid var(--ui-border); }
.live { height: 100%; }
.words { color: var(--ui-muted); }
dl { display: grid; gap: var(--ui-space-1); margin: 0; font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 9rem minmax(0, 1fr); padding-block: var(--ui-space-1); }
dt { color: var(--ui-muted); }
dd { margin: 0; color: var(--ui-ink); }
</style>
