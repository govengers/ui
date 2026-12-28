<script setup lang="ts">
// Make it yours: a colour, the corners, the heading face and the density on top of the look. Every
// change shows at once on the page and in the application beside it; the verdict measures the pairs
// the pieces paint, the block below is what goes into the project.
import { computed, ref, watch } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Field from '../../../../ui/Field/Field.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Input from '../../../../ui/Input/Input.vue'
import Select from '../../../../ui/Select/Select.vue'
import { choose, density, looks } from '../appearance'
import { inkButtons, leadingOf } from './own'
import { presetCss, tokensOf } from './presets'
import Segments from './Segments.vue'
import { startColour, type Own } from './useOwn'
import { titleOf as nameOf } from '../appearance'

const props = defineProps<{ look: string; own: Own }>()

const colour = computed(() => props.own.choice.value.colour ?? startColour(props.own.look.value))
const typed = ref(colour.value)
const wrong = ref(false)
watch(colour, (value) => { typed.value = value; wrong.value = false })
function type(value: string | number | null): void {
  typed.value = String(value ?? '')
  const hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(typed.value.trim())?.[1]
  wrong.value = false
  if (hex) props.own.set({ colour: `#${hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex}`.toLowerCase() })
}
const says = computed(() => (leadingOf(props.own.look.value) === '--ui-primary'
  ? (props.own.look.value.get('--ui-link') ?? '').includes('#') ? 'The main button, the links and the frame. What is chosen keeps its own colour.' : 'The main button and where you are. Links keep their own colour.'
  : inkButtons(props.own.look.value) ? 'Links and what is chosen. The buttons of this look stay ink.' : 'Links, what is chosen and the main button.'))

const own = (name: string): number => {
  const raw = props.own.look.value.get(name) ?? '0'
  return Math.min(20, parseFloat(raw))
}
const radius = computed(() => props.own.choice.value.radius ?? own('--ui-radius-control'))

const family = (look: string): string => {
  const tokens = tokensOf(look)
  const raw = tokens.get('--ui-font-display') ?? ''
  return (raw.startsWith('var(') ? tokens.get('--ui-font-sans') ?? '' : raw).split(',')[0]!.replaceAll('"', '')
}
const faces = computed(() => looks.map(({ preset }) => ({ value: preset, label: preset === props.look ? `${family(preset)}, as designed` : family(preset) })))
const face = computed({ get: () => props.own.choice.value.face ?? props.look, set: (value) => props.own.set({ face: value === props.look ? undefined : value }) })
const tight = computed({ get: () => density.value, set: (value) => choose({ density: value }) })
const densities = [{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }] as const

const changed = computed(() => props.own.css.value !== '')
const failing = computed(() => props.own.verdict.value.failing)
// The words a person has for the grounds and marks that can fail.
const plain: Record<string, string> = {
  '--ui-link': 'Links', '--ui-accent': 'What is on', '--ui-on-accent': 'Text on the colour', '--ui-on-primary': 'Text on the main button', '--ui-focus': 'The focus ring', '--ui-on-accent-soft': 'Text on its tint', '--ui-selected': 'A chosen row', '--ui-chart': 'Charts',
  '--ui-bg': 'the page', '--ui-surface': 'a card', '--ui-raised': 'a dialog', '--ui-surface-2': 'a hovered row', '--ui-track': 'an empty bar',
}
const worst = computed(() => [...failing.value].sort((a, b) => a.ratio / a.min - b.ratio / b.min).slice(0, 3).map(({ fg, bg, scheme, ratio, min }) => ({
  key: `${fg}${bg}${scheme}`, text: `${plain[fg] ?? fg} on ${plain[bg] ?? bg}, ${scheme}: ${ratio.toFixed(1)}, needs ${min}`,
})))
const block = computed(() => (props.own.css.value ? `/* After ui/presets/${props.look}.css */\n${props.own.css.value}` : ''))
const lines = computed(() => presetCss(props.look).match(/--ui-[\w-]+\s*:/g)?.length ?? 0)
</script>

<template>
  <section class="own" aria-labelledby="own">
    <h2 id="own">Make it yours</h2>
    <Field label="Your colour" :hint="says" :error="wrong ? 'Six digits after the #, like #0f766e.' : undefined">
      <div class="colour">
        <input class="well" type="color" aria-label="Pick your colour" :value="colour" @input="props.own.set({ colour: ($event.target as HTMLInputElement).value })">
        <Input :model-value="typed" name="colour" spellcheck="false" autocapitalize="off" @update:model-value="type" @blur="wrong = !/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(typed.trim())" />
      </div>
    </Field>
    <div class="row">
      <label for="corners">Corners</label><output for="corners">{{ radius }} px</output>
      <input id="corners" type="range" min="0" max="20" step="1" :value="radius" @input="props.own.set({ radius: Number(($event.target as HTMLInputElement).value) })">
    </div>
    <Field label="Headings in"><Select v-model="face" name="face" :options="faces" /></Field>
    <div class="row"><span>Density</span><Segments v-model="tight" class="wide" label="Density" :options="densities" /></div>

    <div class="verdict" role="status" :data-ok="failing.length === 0 || undefined">
      <template v-if="failing.length === 0">
        <Icon name="check" size="sm" />
        <p>All {{ props.own.verdict.value.measured }} pairs can be read, light and dark.</p>
      </template>
      <template v-else>
        <Icon name="triangle-alert" size="sm" />
        <div>
          <p>{{ failing.length === 1 ? 'One pair is' : `${failing.length} pairs are` }} too faint.</p>
          <ul><li v-for="each in worst" :key="each.key">{{ each.text }}</li><li v-if="failing.length > worst.length">and {{ failing.length - worst.length }} more</li></ul>
          <Button v-if="props.own.better.value" size="sm" @click="props.own.set({ colour: props.own.better.value })"><template #icon><span class="swatch" :style="{ background: props.own.better.value }" /></template>Take {{ props.own.better.value }}</Button>
        </div>
      </template>
    </div>

    <div class="out">
      <template v-if="changed">
        <pre tabindex="0" aria-label="Your tokens"><code>{{ block }}</code></pre>
        <div class="actions">
          <CopyButton size="md" variant="secondary" :value="block" :label="failing.length === 0 ? 'Copy your tokens' : 'Copy them, too faint or not'" />
          <Button variant="ghost" @click="props.own.set({ colour: undefined, radius: undefined, face: undefined })">Back to {{ nameOf(look) }}</Button>
        </div>
      </template>
      <p v-else>Your tokens stand here once you change something. {{ nameOf(look) }} itself sets {{ lines }}.</p>
    </div>
  </section>
</template>

<style scoped>
.own { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-4); }
h2 { font-size: var(--ui-text-lg); }
.colour { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-2); }
.well { width: calc(1.4 * var(--ui-control-h)); height: var(--ui-control-h); padding: 0.1875rem; border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); cursor: pointer; }
.well::-webkit-color-swatch-wrapper { padding: 0; }
.well::-webkit-color-swatch { border: 0; border-radius: max(0px, calc(var(--ui-radius-control) - 0.25rem)); }
.well::-moz-color-swatch { border: 0; border-radius: max(0px, calc(var(--ui-radius-control) - 0.25rem)); }
.row { display: grid; grid-template-columns: 1fr auto; gap: var(--ui-space-1) var(--ui-space-2); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-medium); }
output { color: var(--ui-muted); font-weight: var(--ui-weight-normal); }
.row input, .row .wide { grid-column: 1 / -1; width: 100%; margin: 0; }
.row input { height: 1.75rem; cursor: pointer; }
.wide { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; }
.verdict { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-2); padding: var(--ui-space-3); border-radius: var(--ui-radius-control); background: var(--ui-warning-soft); color: var(--ui-on-warning-soft); font-size: var(--ui-text-sm); }
.verdict[data-ok] { background: var(--ui-success-soft); color: var(--ui-on-success-soft); }
.verdict svg { margin-block-start: 0.15em; }
.verdict > div { display: grid; justify-items: start; gap: var(--ui-space-2); }
.verdict ul { margin: 0; padding: 0; list-style: none; }
.swatch { display: block; width: 1rem; height: 1rem; border-radius: var(--ui-radius-sm); }
.out { display: grid; gap: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
pre { max-height: 11rem; margin: 0; padding: var(--ui-space-3); overflow: auto; border-radius: var(--ui-radius-control); background: var(--ui-sunk); color: var(--ui-ink); font-size: var(--ui-text-xs); }
.actions { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@media (pointer: coarse) { .row input { height: var(--ui-touch-min); } }
</style>
