<script setup lang="ts">
// The type of the look on screen, in the words of an application instead of "Aa".
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { density } from '../appearance'
import { settled } from './own'
import TokenName from './TokenName.vue'

const props = defineProps<{ tokens: Map<string, string> }>()
const steps = [
  { token: '--ui-text-3xl', use: 'the one headline figure', words: '€282,990', display: true },
  { token: '--ui-text-2xl', use: 'the title of a page', words: 'Orders waiting for payment', display: true },
  { token: '--ui-text-xl', use: 'the name of a record, the sign-in', words: 'Sign in to Ostermoor Coffee', display: true },
  { token: '--ui-text-lg', use: 'a card, a dialog, a sheet', words: 'Delivery address', display: true },
  { token: '--ui-text-md', use: 'the text of a page', words: 'The roastery delivers on Tuesdays and Fridays. What is ordered before 14:00 leaves the same day; for more than 30 kg the driver calls first.' },
  { token: '--ui-text-sm', use: 'table cells, notes, messages', words: 'Hotel Seeblick, Überlingen, 12 × Sierra Nevada 1 kg, €418.80' },
  { token: '--ui-text-xs', use: 'dates, counts, hints', words: 'Changed by Aleksandra Wiśniewska-Kowalczyk on Jan 14, 2027 at 09:12' },
] as const

const value = (name: string): string => settled(props.tokens, name)
/** Measured, not read: the density and the screen change a size as well. */
const samples = useTemplateRef<HTMLElement[]>('samples')
const sizes = ref<readonly number[]>([])
watch([() => props.tokens, density], async () => {
  await nextTick()
  sizes.value = (samples.value ?? []).map((sample) => Math.round(parseFloat(getComputedStyle(sample).fontSize) * 10) / 10)
}, { immediate: true, flush: 'post' })
const family = (name: string): string => value(name).split(',')[0]!.replaceAll('"', '')
const faces = computed(() => {
  const [text, display, mono] = ['--ui-font-sans', '--ui-font-display', '--ui-font-mono'].map(family) as [string, string, string]
  return [
    ...(display === text ? [{ token: '--ui-font-sans', name: text, use: 'text and headings', font: 'var(--ui-font-sans)' }] : [{ token: '--ui-font-display', name: display, use: 'headings and the large figure', font: 'var(--ui-font-display)' }, { token: '--ui-font-sans', name: text, use: 'text', font: 'var(--ui-font-sans)' }]),
    { token: '--ui-font-mono', name: mono, use: value('--ui-font-figures') === value('--ui-font-mono') ? 'code, numbers of records, figures in tables' : 'code and numbers of records', font: 'var(--ui-font-mono)' },
  ]
})
</script>

<template>
  <div class="letters">
    <ul class="faces">
      <li v-for="face in faces" :key="face.token">
        <p class="face" :style="{ fontFamily: face.font }">{{ face.name }}</p>
        <p class="glyphs" :style="{ fontFamily: face.font }">AaBbGgRrßäé 0123456789 €%&amp;@</p>
        <p class="use">{{ face.use }}</p>
      </li>
    </ul>
    <dl>
      <div v-for="(step, index) in steps" :key="step.token">
        <dt><TokenName :name="step.token" /><span>{{ sizes[index] === undefined ? '' : `${sizes[index]} px, ` }}{{ step.use }}</span></dt>
        <dd ref="samples" :class="{ 'ui-display': 'display' in step }" :style="{ fontSize: `var(${step.token})` }">{{ step.words }}</dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.faces { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(15rem, 100%), 1fr)); gap: var(--ui-space-5); margin: 0 0 var(--ui-space-6); padding: 0; list-style: none; }
.face { font-size: var(--ui-text-xl); }
.glyphs { color: var(--ui-ink-2); overflow-wrap: anywhere; }
.use, dt span { color: var(--ui-muted); font-size: var(--ui-text-sm); }
dl { margin: 0; }
dl > div { display: grid; grid-template-columns: 13rem minmax(0, 1fr); align-items: baseline; gap: var(--ui-space-5); padding-block: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
dt { display: grid; }
dd { margin: 0; overflow-wrap: anywhere; }
dd.ui-display { line-height: var(--ui-leading-tight); }
@media (max-width: 40rem) { dl > div { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-1); } }
</style>
