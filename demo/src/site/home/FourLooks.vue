<script setup lang="ts">
// The same list in four looks next to each other, in its phone layout: narrow enough that four of
// them can be read side by side. Pressing one puts the whole site in it. On a phone it is one list
// that changes its look where it stands, so nobody has to remember the one before.
import { computed, ref } from 'vue'
import { lookColours } from 'virtual:catalog'
import { RouterLink } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import { choose, looks, theme, titleOf, wanted } from '../appearance'
import LiveView from '../guides/LiveView.vue'
import { phone } from '../screen'

/** Four that share neither a face nor a frame. */
const four = computed(() => ['paper', 'slate', 'signal', 'orchard'].flatMap((name) => looks.filter((look) => look.preset === name)))
const shown = ref('paper')
const one = computed(() => four.value.find(({ preset }) => preset === shown.value))
</script>

<template>
  <section aria-labelledby="four">
    <header>
      <h2 id="four">The same orders in four looks</h2>
      <p>One page, one set of files. {{ phone ? 'Change the look' : 'Press a look and this site wears it' }}, or <RouterLink to="/looks">compare all {{ looks.length }} screen by screen</RouterLink>.</p>
    </header>
    <div v-if="phone" class="one">
      <SegmentedControl v-model="shown" block label="Look of the orders" :options="four.map(({ preset }) => ({ value: preset, label: titleOf(preset) }))" />
      <LiveView class="picture" path="/orders" :look="shown" :theme="theme" :width="360" :ground="lookColours[shown]?.ground" />
      <p>{{ one?.suits }}</p>
      <Button :disabled="wanted === shown" @click="choose({ look: shown })">Show the site in {{ titleOf(shown) }}</Button>
    </div>
    <ul v-else class="four">
      <li v-for="look in four" :key="look.preset" :data-on="wanted === look.preset || undefined">
        <LiveView class="picture" path="/orders" :look="look.preset" :theme="theme" :width="360" :ground="lookColours[look.preset]?.ground" />
        <h3><button type="button" :aria-pressed="wanted === look.preset" :aria-label="`Show the site in ${titleOf(look.preset)}`" @click="choose({ look: look.preset })">{{ titleOf(look.preset) }}</button></h3>
        <p>{{ look.suits }}</p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
header { margin-block-end: var(--ui-space-6); }
h2 { font-size: var(--ui-text-2xl); }
header p { max-width: 48rem; margin-block-start: var(--ui-space-2); color: var(--ui-muted); text-wrap: pretty; }
.four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ui-space-6); margin: 0; padding: 0; list-style: none; }
.four li { position: relative; }
.picture { height: 27rem; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
li[data-on] .picture { border-color: var(--ui-accent); box-shadow: 0 0 0 1px var(--ui-accent); }
h3 { margin-block: var(--ui-space-3) var(--ui-space-1); font-size: var(--ui-text-md); }
h3 button { padding: 0; border: 0; background: none; font: inherit; color: var(--ui-ink); }
/* The name is the button, the picture belongs to it. */
h3 button::after { content: ""; position: absolute; inset: 0; border-radius: var(--ui-radius-card); }
h3 button:focus-visible { outline: none; }
h3 button:focus-visible::after { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
li p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (hover: hover) { li:hover:not([data-on]) .picture { border-color: var(--ui-border-strong); } }
@media (max-width: 64rem) { .four { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.one { display: grid; justify-items: start; gap: var(--ui-space-3); }
.one > :is(.picture, :first-child) { width: 100%; }
.one .picture { height: 30rem; }
.one p { min-height: calc(2em * var(--ui-leading)); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
