<script setup lang="ts">
// /patterns: the guides by the situation somebody is in. The picture beside them is the running
// application, at the thing the guide under the pointer or the focus ends in.
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { guides } from 'virtual:patterns'
import { density, look, theme } from '../appearance'
import { phone } from '../screen'
import Piece from './figures/Piece.vue'
import LiveView from './LiveView.vue'
import { groundOf } from './presets'
import { situations, type Step } from './situations'

const guideOf = (slug: string) => guides.find((guide) => guide.slug === slug)!
const steps = situations.flatMap((situation) => situation.guides)
const slug = ref('building-a-list-page')
const step = computed<Step>(() => steps.find((each) => each.slug === slug.value)!)
/** The application stays where it was while a piece is shown over it. */
const view = ref<Step>(step.value)
let rest: ReturnType<typeof setTimeout> | undefined
/** A pointer on its way across the list changes nothing. */
function point(to: string, wait = 90): void {
  clearTimeout(rest)
  rest = setTimeout(() => {
    slug.value = to
    if (step.value.path) view.value = step.value
  }, wait)
}
</script>

<template>
  <article class="guides">
    <header>
      <h1 class="ui-display">Patterns</h1>
      <p>A piece answers for itself. These guides say what goes where when a page needs several of them, in which states, and why.</p>
    </header>
    <div class="body">
      <div class="list">
        <section v-for="situation in situations" :key="situation.title">
          <h2>{{ situation.title }}</h2>
          <ul @pointerleave="point(slug, 0)">
            <li v-for="each in situation.guides" :key="each.slug" :data-on="(!phone && each.slug === slug) || undefined" @pointerenter="point(each.slug)" @focusin="point(each.slug, 0)">
              <h3><RouterLink :to="`/patterns/${each.slug}`">{{ guideOf(each.slug).title }}</RouterLink></h3>
              <p>{{ guideOf(each.slug).line }}</p>
            </li>
          </ul>
        </section>
      </div>
      <div v-if="!phone" class="picture" aria-hidden="true">
        <LiveView class="live" :look="look" :theme="theme" :density="density" :path="view.path ?? '/'" :show="view.show ?? 'normal'" :width="1180" :ground="groundOf(look)" />
        <Transition name="over"><div v-if="step.piece" :key="step.piece" class="over" inert><Piece :path="step.piece" /></div></Transition>
      </div>
    </div>
  </article>
</template>

<style scoped>
.guides { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-8); }
h1 { font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-lg); }
.body { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--ui-space-12); align-items: start; }
.list { display: grid; gap: var(--ui-space-8); }
.list h2 { margin-block-end: var(--ui-space-2); font-size: var(--ui-text-xl); }
ul { margin: 0 calc(-1 * var(--ui-space-3)); padding: 0; list-style: none; }
li { position: relative; padding: var(--ui-space-2) var(--ui-space-3); border-radius: var(--ui-radius-control); transition: background-color var(--ui-duration-fast) var(--ui-ease); }
li[data-on] { background: var(--ui-surface-2); }
h3 { font-family: var(--ui-font-sans); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); letter-spacing: normal; }
h3 a { color: inherit; text-decoration: none; }
h3 a::after { content: ""; position: absolute; inset: 0; border-radius: inherit; }
h3 a:focus-visible { outline: none; }
h3 a:focus-visible::after { outline: 2px solid var(--ui-focus); }
@media (hover: hover) { li:hover h3 a { color: var(--ui-accent); text-decoration: underline; } }
li p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.picture { position: sticky; top: calc(var(--ui-sticky-top) + var(--ui-space-4)); aspect-ratio: 5 / 4; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: min(var(--ui-radius-card), 0.75rem); overflow: hidden; }
.live { position: absolute; inset: 0; }
.over { position: absolute; inset: 0; display: grid; align-content: center; padding: var(--ui-space-6); background: var(--ui-bg); overflow: hidden; }
.over-enter-active, .over-leave-active { transition: opacity var(--ui-duration) var(--ui-ease); }
.over-enter-from, .over-leave-to { opacity: 0; }
@media (max-width: 48rem) { .body { grid-template-columns: minmax(0, 1fr); } li + li { border-block-start: var(--ui-border-width) solid var(--ui-divider); border-radius: 0; } li { padding-block: var(--ui-space-3); } }
</style>
