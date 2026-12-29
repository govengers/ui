<script setup lang="ts">
// One application: its name, the way in, what it is about, how it looks right now, what it is made
// of. On a phone the way in stands above the picture, and the picture is the application on a phone.
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { lookColours, pieces } from 'virtual:catalog'
import { RouterLink } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import type { SampleEntry } from '../../samples/sample'
import { appAddress, chosen, dressOf, titleOf } from '../appearance'
import { applicationPrompt, repository } from '../files/prompts'
import LiveView from '../guides/LiveView.vue'
import { small } from '../screen'
import { aboutOf, carriedBy } from './about'

const props = defineProps<{ app: SampleEntry }>()
const about = computed(() => aboutOf(props.app.id))
const dress = computed(() => dressOf(props.app))
const made = computed(() => carriedBy(props.app.id))
const all = ref(false)
const facts = useTemplateRef('facts')
/** The rest stands before the button that brought it: whoever comes by keys goes on at the first of them. */
async function toggle(): Promise<void> {
  all.value = !all.value
  await nextTick()
  if (all.value) facts.value?.querySelectorAll<HTMLElement>('dd a')[made.value.names.length]?.focus({ preventScroll: true })
}
/** For who has seen something in it and wants to know how it is done. */
const views = computed(() => `${import.meta.env.BASE_URL}apps/${props.app.id}.md`)
const folder = computed(() => `${repository}/tree/main/demo/src/samples/${props.app.id}`)
const parts = computed(() => [...made.value.names, ...(all.value ? made.value.rest : [])].flatMap((name) => pieces.filter((piece) => piece.name === name)))
/** In the look that stands on the screen, not in the one it was drawn in. */
const prompt = computed(() => applicationPrompt({ ...props.app, look: dress.value.look }))
</script>

<template>
  <section :id="app.id" class="row" :aria-labelledby="`app-${app.id}`">
    <a class="picture" :href="appAddress(app.id)" tabindex="-1" aria-hidden="true"><LiveView :key="String(small)" class="view" :app="app.id" v-bind="dress" :width="small ? 390 : 980" :ground="lookColours[dress.look]?.ground" /></a>
    <div class="head">
      <h2 :id="`app-${app.id}`">{{ app.name }}<span class="kind">{{ about.kind }}</span></h2>
      <p class="scene">{{ about.scene }}</p>
      <p class="try">Open it and {{ about.attempt.charAt(0).toLowerCase() }}{{ about.attempt.slice(1) }}</p>
      <div class="actions">
        <Button variant="primary" :href="appAddress(app.id)" :aria-label="`Open ${app.name}`">Open {{ app.name }}</Button>
        <CopyButton :value="prompt" :label="`Copy the ${app.name} prompt`" size="md" variant="secondary" />
      </div>
    </div>
    <dl ref="facts" class="more">
      <!-- Once somebody chose a look, all of them wear it, and the bar says which. -->
      <div v-if="!chosen"><dt>Shown in</dt><dd>{{ titleOf(dress.look) }}</dd></div>
      <div><dt>Made with</dt><dd><template v-for="(piece, index) in parts" :key="piece.to"><RouterLink :to="piece.to">{{ piece.name }}</RouterLink>{{ index < parts.length - 1 ? ', ' : '' }}</template><template v-if="made.rest.length > 0">{{ all ? '. ' : ' and ' }}<button type="button" :aria-expanded="all" @click="toggle">{{ all ? 'Show six' : `${made.rest.length} more` }}</button></template></dd></div>
      <div><dt>Source</dt><dd><a :href="views">What each view shows, and its files</a>, <a :href="folder">on GitHub</a></dd></div>
    </dl>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template: "picture head" auto "picture more" 1fr / minmax(0, 3fr) minmax(0, 2fr); gap: var(--ui-space-5) var(--ui-space-8); }
.picture { grid-area: picture; display: block; align-self: start; overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
.view { aspect-ratio: 16 / 10; }
.head { grid-area: head; display: grid; gap: var(--ui-space-4); }
h2 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); font-size: var(--ui-text-2xl); }
.kind { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
.scene { font-size: var(--ui-text-lg); text-wrap: pretty; }
/* What to do there stands before the way in. */
.try { color: var(--ui-ink-2); text-wrap: pretty; }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.more { grid-area: more; display: grid; align-content: start; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); }
.more > div { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: var(--ui-space-3); }
dt { color: var(--ui-muted); }
dd { margin: 0; color: var(--ui-ink-2); }
dd button { padding: 0; border: 0; background: none; color: var(--ui-link); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
@media (hover: hover) { .picture:hover { border-color: var(--ui-accent); } }
/* The names of the pieces as high as a finger, line for line. */
@media (pointer: coarse) { dd:has(a) { line-height: var(--ui-touch-min); } dd :is(a, button) { display: inline-block; line-height: inherit; } }
@media (max-width: 64rem) { .row { grid-template: "head" auto "picture" auto "more" auto / minmax(0, 1fr); } }
/* High enough for the figure the text names. */
@media (max-width: 48rem) { .view { height: 28rem; aspect-ratio: auto; } .more > div:has(a) { grid-template-columns: minmax(0, 1fr); gap: 0; } }
</style>
