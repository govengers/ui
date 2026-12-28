<script setup lang="ts">
// The chooser: every look as its real application, all showing the same screen, so they compare at a
// glance. Looks derived from a brand (scripts/brand) come first.
import { computed, ref } from 'vue'
import Button from '../../ui/Button/Button.vue'
import Tabs from '../../ui/Tabs/Tabs.vue'
import LookThumbnail from './LookThumbnail.vue'
import { instruction, looks as shipped, type Look } from './looks'
import { brandLooks } from './presets'

const looks = [...brandLooks, ...shipped]
const screens = [
  { value: 'home', label: 'Start page', path: '/' }, { value: 'list', label: 'List', path: '/customers' },
  { value: 'detail', label: 'Record', path: '/customers/cus-001' }, { value: 'settings', label: 'Settings', path: '/settings' }, { value: 'login', label: 'Sign-in', path: '/login' },
]
const screen = ref('home')
const path = computed(() => screens.find(each => each.value === screen.value)!.path)
const shells: Record<Look['shell'], string> = { bar: 'Top bar and sidebar', sidebar: 'Full-height sidebar', top: 'Navigation in a row', tiles: 'Large navigation tiles' }

const copied = ref<string>()
async function copy(look: Look): Promise<void> {
  await navigator.clipboard.writeText(instruction(look, brandLooks.includes(look)))
  copied.value = look.preset
}
const base = import.meta.env.BASE_URL
</script>

<template>
  <article class="looks">
    <header>
      <h1>Looks</h1>
      <p>One project keeps one look; the next project takes another. Pick a screen to compare, open a look to click through it, then copy its instruction into your coding agent.</p>
    </header>
    <Tabs v-model="screen" :items="screens.map(({ value, label }) => ({ value, label }))" label="Screen to compare" />
    <ul class="grid">
      <li v-for="look in looks" :key="look.preset">
        <LookThumbnail :look="look" :path="path" />
        <h2>{{ look.preset }}</h2>
        <p>{{ look.suits }} {{ shells[look.shell] }}.</p>
        <div class="actions">
          <Button size="sm" :href="`${base}app/starter/?look=${look.preset}`">Open application</Button>
          <Button size="sm" variant="ghost" @click="copy(look)">{{ copied === look.preset ? 'Copied' : 'Copy instruction' }}</Button>
        </div>
      </li>
    </ul>
  </article>
</template>

<style scoped>
.looks { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-6); }
h1 { margin-bottom: var(--ui-space-2); font-size: var(--ui-text-2xl); }
header p { max-width: var(--ui-measure); color: var(--ui-muted); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(28rem, 100%), 1fr)); gap: var(--ui-space-8) var(--ui-space-6); margin: 0; padding: 0; list-style: none; }
.grid h2 { margin: var(--ui-space-3) 0 var(--ui-space-1); font-size: var(--ui-text-lg); }
.grid p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
.actions { display: flex; gap: var(--ui-space-2); margin-top: var(--ui-space-3); }
</style>
