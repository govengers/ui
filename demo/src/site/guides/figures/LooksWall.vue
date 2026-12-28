<script setup lang="ts">
// The table of "Choosing a look", as the looks themselves.
import { RouterLink } from 'vue-router'
import { density, looks, theme, titleOf } from '../../appearance'
import LiveView from '../LiveView.vue'
import { groundOf } from '../presets'

const frames = { bar: 'bar and sidebar', sidebar: 'sidebar', top: 'areas on top', tiles: 'tiles' }
</script>

<template>
  <ul class="wall">
    <li v-for="look in looks" :key="look.preset">
      <LiveView class="picture" :look="look.preset" :theme="theme" :density="density" :ground="groundOf(look.preset)" />
      <h3><RouterLink :to="`/looks/${look.preset}`">{{ titleOf(look.preset) }}</RouterLink></h3>
      <p>{{ look.suits }}</p>
      <dl>
        <div><dt>Frame</dt><dd>{{ frames[look.shell] }}</dd></div>
        <div><dt>Start page</dt><dd>{{ look.dashboard }}</dd></div>
        <div><dt>Main list</dt><dd>{{ look.list }}</dd></div>
        <div><dt>Sign-in panel</dt><dd>{{ look.pattern }}</dd></div>
      </dl>
    </li>
  </ul>
</template>

<style scoped>
.wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--ui-space-6) var(--ui-space-5); margin: 0; padding: 0; list-style: none; }
li { position: relative; }
.picture { aspect-ratio: 16 / 9; border: var(--ui-border-width) solid var(--ui-border); border-radius: min(var(--ui-radius-card), 0.625rem); }
h3 { margin-block: var(--ui-space-2) 0; font-size: var(--ui-text-lg); }
h3 a { color: inherit; text-decoration: none; }
h3 a::after { content: ""; position: absolute; inset: 0; }
@media (hover: hover) { li:hover h3 a { color: var(--ui-accent); text-decoration: underline; } }
p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
dl { display: grid; margin: var(--ui-space-2) 0 0; font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); }
dt { color: var(--ui-muted); }
dd { margin: 0; overflow-wrap: anywhere; }
</style>
