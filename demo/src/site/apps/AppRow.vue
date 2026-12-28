<script setup lang="ts">
import { computed } from 'vue'
import { lookColours, pieces } from 'virtual:catalog'
import { RouterLink } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import type { SampleEntry } from '../../samples/sample'
import { appAddress, dressOf, titleOf } from '../appearance'
import { applicationPrompt } from '../files/prompts'
import LiveView from '../guides/LiveView.vue'
import { aboutOf, carriedBy } from './about'

const props = defineProps<{ app: SampleEntry }>()
const about = computed(() => aboutOf(props.app.id))
const dress = computed(() => dressOf(props.app))
const made = computed(() => carriedBy(props.app.id))
const parts = computed(() => made.value.names.flatMap((name) => pieces.filter((piece) => piece.name === name)))
</script>

<template>
  <section class="row" :aria-labelledby="`app-${app.id}`">
    <a class="picture" :href="appAddress(app.id)" tabindex="-1" aria-hidden="true"><LiveView class="view" :app="app.id" v-bind="dress" :width="1280" :ground="lookColours[dress.look]?.ground" /></a>
    <div class="words">
      <h2 :id="`app-${app.id}`">{{ app.name }}<span class="kind">{{ about.kind }}</span></h2>
      <p class="scene">{{ about.scene }}</p>
      <dl>
        <div><dt>Try this</dt><dd>{{ about.attempt }}</dd></div>
        <div><dt>Shown in</dt><dd>{{ titleOf(dress.look) }}</dd></div>
        <div><dt>Made with</dt><dd><template v-for="(piece, index) in parts" :key="piece.to"><RouterLink :to="piece.to">{{ piece.name }}</RouterLink>{{ index < parts.length - 1 ? ', ' : '' }}</template><template v-if="made.more > 0"> and {{ made.more }} more</template></dd></div>
      </dl>
      <div class="actions">
        <Button variant="primary" :href="appAddress(app.id)" :aria-label="`Open ${app.name}`">Open {{ app.name }}</Button>
        <CopyButton :value="applicationPrompt(app)" label="Copy the prompt" size="md" variant="secondary" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.row { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--ui-space-8); align-items: center; }
.picture { display: block; overflow: hidden; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
.view { aspect-ratio: 16 / 10; }
.words { display: grid; gap: var(--ui-space-4); }
h2 { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-3); font-size: var(--ui-text-2xl); }
.kind { color: var(--ui-muted); font-family: var(--ui-font-sans); font-size: var(--ui-text-md); font-weight: var(--ui-weight-normal); letter-spacing: normal; }
.scene { font-size: var(--ui-text-lg); text-wrap: pretty; }
dl { display: grid; gap: var(--ui-space-2); margin: 0; font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); gap: var(--ui-space-3); }
dt { color: var(--ui-muted); }
dd { margin: 0; color: var(--ui-ink-2); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@media (hover: hover) { .picture:hover { border-color: var(--ui-accent); } }
@media (max-width: 64rem) { .row { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); } }
</style>
