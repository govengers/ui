<script setup lang="ts">
// Beside the results: what the marked one is, before anybody goes there. With nothing typed yet it
// says what the search understands.
import { computed } from 'vue'
import { elsewhere, pieces } from 'virtual:catalog'
import { apps, looks, titleOf } from '../appearance'
import LookMark from '../frame/LookMark.vue'

const props = defineProps<{ pick: { group: string; id: string; label: string; hint?: string | undefined } | undefined }>()

const piece = computed(() => (props.pick?.group === 'pieces' ? pieces.find((each) => each.to === props.pick!.id) : undefined))
const instead = computed(() => (props.pick?.group === 'elsewhere' ? elsewhere.find((each) => each.words.includes(props.pick!.label.toLowerCase())) : undefined))
const look = computed(() => (props.pick?.group === 'looks' ? looks.find((each) => titleOf(each.preset) === props.pick!.label) : undefined))
const app = computed(() => (props.pick?.group === 'apps' ? apps.find((each) => each.id === props.pick!.id) : undefined))
</script>

<template>
  <div class="preview">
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
      <div class="mark"><LookMark :look="look.preset" /></div>
      <h2>{{ titleOf(look.preset) }}</h2>
      <p>{{ look.suits }}</p>
    </template>
    <template v-else-if="app">
      <h2>{{ app.name }}</h2>
      <p>{{ app.job }}</p>
    </template>
    <p v-else class="words">Names from other libraries work too: "side panel" finds Sheet, "kpi" finds StatusTile.</p>
  </div>
</template>

<style scoped>
.preview { display: flex; flex-direction: column; justify-content: center; gap: var(--ui-space-2); height: 100%; padding: var(--ui-space-6); }
h2 { font-size: var(--ui-text-lg); }
p { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.words { color: var(--ui-muted); }
.mark { width: 12rem; margin-block-end: var(--ui-space-3); overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-sm); }
</style>
