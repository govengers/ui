<script setup lang="ts">
// /looks/<look>: one look, large and alive, with what it is made of, and beside it the few things a
// project changes. Opening the page puts the site into the look; choosing another look in the
// header leads to that one's page.
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import { instruction } from '../../looks'
import { brandLooks } from '../../presets'
import { choose, density, look as worn, looks } from '../appearance'
import Letters from './Letters.vue'
import LookFiles from './LookFiles.vue'
import MotionBoard from './MotionBoard.vue'
import OwnLook from './OwnLook.vue'
import Pairs from './Pairs.vue'
import Shapes from './Shapes.vue'
import Stage from './Stage.vue'
import Unknown from './Unknown.vue'
import { useOwn } from './useOwn'
import { titleOf as nameOf } from '../appearance'
import { words } from './words'

const props = defineProps<{ look: string }>()
const route = useRoute()
const router = useRouter()
const index = computed(() => looks.findIndex(({ preset: name }) => name === props.look))
const look = computed(() => looks[index.value])
const to = (step: 1 | -1) => looks[(index.value + step + looks.length) % looks.length]!.preset

watch(() => props.look, (name) => { if (look.value) choose({ look: name }) }, { immediate: true })
watch(worn, (name) => { if (name !== props.look && look.value) void router.replace({ path: `/looks/${name}`, query: route.query }) })

const own = useOwn(() => (look.value ? props.look : 'neutral'))
const said = computed(() => words[props.look])
const text = computed(() => {
  if (!look.value) return ''
  const { face } = own.choice.value
  return [
    instruction(look.value, brandLooks.includes(look.value)),
    ...(face ? [`Our headings have the letters of the look "${face}": copy ui/fonts/${face}.css with the files it names for them to src/ui/fonts/ and import it beside fonts/${props.look}.css.`] : []),
    ...(own.css.value ? [`These tokens are ours. Put them into src/ui/presets/own.css and import it last, after presets/${props.look}.css:\n\n${own.css.value}`] : []),
    ...(density.value === 'compact' ? ['It is compact: write data-density="compact" on <html>.'] : []),
  ].join('\n\n')
})
const frames = { bar: 'a bar on top and a sidebar', sidebar: 'a sidebar of full height', top: 'the areas in a row on top', tiles: 'large tiles at the side' }
const arranged = { panes: ' in panes', account: ' as an account', next: ' with one job at a time' }
const patterns = { herringbone: 'a herringbone', signals: 'twelve signals over time', 'account book': 'a page of an account book', 'loading bays': 'numbered loading bays', 'depth lines': 'the depth lines of a sea chart', 'planting plan': 'the plan of an orchard', 'round tiles': 'big and small round tiles', none: '' }
</script>

<template>
  <Unknown v-if="!look" :title="`There is no look “${props.look}”`" :links="looks.map(({ preset, suits }) => ({ to: `/looks/${preset}`, label: nameOf(preset), line: suits }))" />
  <article v-else class="look-page">
    <header class="head">
      <div>
        <h1 class="ui-display">{{ nameOf(props.look) }}</h1>
        <p class="lead">{{ look.suits }}</p>
      </div>
      <nav aria-label="Looks">
        <Button variant="ghost" :to="{ path: `/looks/${to(-1)}`, query: route.query }"><template #icon><Icon name="chevron-left" size="sm" /></template>{{ nameOf(to(-1)) }}</Button>
        <Button variant="ghost" :to="{ path: `/looks/${to(1)}`, query: route.query }">{{ nameOf(to(1)) }}<template #trailing><Icon name="chevron-right" size="sm" /></template></Button>
      </nav>
    </header>

    <div class="body">
      <Stage :look="props.look" :tokens="own.worn.value" />

      <aside class="side">
        <OwnLook :look="props.look" :own="own" />
        <div class="take">
          <h2>Take it</h2>
          <pre tabindex="0" aria-label="Instruction for a coding agent">{{ text }}</pre>
          <CopyButton size="md" variant="secondary" :value="text" :label="`Copy the ${nameOf(props.look)} instruction`" />
        </div>
      </aside>

      <div class="main">
        <section v-if="said" class="for">
          <div>
            <h2>What makes it {{ nameOf(props.look) }}</h2>
            <p>{{ said.decision }}</p>
            <p>The frame is {{ frames[look.shell] }}, the start page is <RouterLink :to="`/pages/${look.dashboard}`">{{ look.dashboard }}</RouterLink>{{ look.arrange ? arranged[look.arrange] : '' }}{{ look.pictures ? ' with pictures' : '' }}, the main list <RouterLink :to="`/pages/${look.list}`">{{ look.list }}</RouterLink>{{ look.pattern === 'none' ? '' : `, and the sign-in stands beside a panel with ${patterns[look.pattern]}` }}.</p>
          </div>
          <div>
            <h2>When not to take it</h2>
            <p>{{ said.not.why }} Then <RouterLink :to="`/looks/${said.not.take}`">{{ nameOf(said.not.take) }}</RouterLink> serves better.</p>
          </div>
        </section>

        <section><h2>Letters</h2><Letters :tokens="own.tokens.value" /></section>
        <section><h2>Colours, one on the other</h2><p class="about">The number is the measured contrast. Text needs 4.5, a mark or a line needs 3. Press the name of a token to copy it.</p><Pairs :tokens="own.tokens.value" /></section>
        <section><h2>Corners and depth</h2><Shapes :tokens="own.tokens.value" /></section>
        <section><h2>Movement</h2><p class="about">Press them. This is how the pieces move in this look, without a line of code on the page.</p><MotionBoard :key="props.look" :tokens="own.tokens.value" /></section>
        <section><h2>Files to copy</h2><LookFiles :look="props.look" :face="own.choice.value.face" :own="own.css.value" /></section>
      </div>
    </div>
  </article>
</template>

<style scoped>
.look-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); }
.head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-5); }
h1 { font-size: var(--ui-text-3xl); line-height: 1.05; }
.lead { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-lg); }
nav { display: flex; gap: var(--ui-space-1); }
/* A Button without a box stands with its words on the edge. */
@media (max-width: 48rem) { nav { margin-inline: calc(-1 * var(--ui-space-3)); } }

.body { display: grid; grid-template-columns: minmax(0, 1fr) 19rem; gap: var(--ui-space-12) var(--ui-space-8); align-items: start; }
.body > .stage { grid-area: 1 / 1; }
.main { grid-area: 2 / 1; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h2 { font-size: var(--ui-text-xl); }
section > h2 { margin-block-end: var(--ui-space-4); }
.about { max-width: var(--ui-measure); margin-block: calc(-1 * var(--ui-space-2)) var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.for { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--ui-space-8); }
.for h2 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-lg); }
.for p + p { margin-block-start: var(--ui-space-2); }
.for p { max-width: var(--ui-measure); color: var(--ui-ink-2); }

.side { grid-area: 1 / 2 / span 2; position: sticky; top: calc(max(var(--ui-sticky-top), var(--ui-topbar-h)) + var(--ui-space-4)); max-height: calc(100dvh - var(--ui-topbar-h) - var(--ui-space-8)); overflow: auto; overscroll-behavior: contain; display: grid; gap: var(--ui-space-6); margin-inline-end: calc(-1 * var(--ui-space-1)); padding: 0 var(--ui-space-1) var(--ui-space-1) var(--ui-space-6); border-inline-start: var(--ui-border-width) solid var(--ui-divider); }
.take { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); }
.take h2 { font-size: var(--ui-text-lg); }
.take pre { max-height: 9rem; margin: 0; padding: var(--ui-space-3); overflow: auto; border-radius: var(--ui-radius-control); background: var(--ui-sunk); font-size: var(--ui-text-xs); white-space: pre-wrap; overflow-wrap: anywhere; }

@media (max-width: 64rem) {
  /* The stage, what can be changed about it, then the rest. */
  .body { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-10); }
  .body > :is(.stage, .side, .main) { grid-area: auto; }
  .side { position: static; max-height: none; margin-inline-end: 0; padding: var(--ui-space-6) 0 0; border-inline-start: 0; border-block-start: var(--ui-border-width) solid var(--ui-divider); }
  .for { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
}
</style>
