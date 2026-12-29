<script setup lang="ts">
// /looks: the same application eight times, alive, each in its own look, all on one screen. Choosing
// one puts the whole site into it. The view, the width and the chosen look are in the address.
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Icon from '../../../../ui/Icon/Icon.vue'
import Menu from '../../../../ui/Menu/Menu.vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import TabPanel from '../../../../ui/Tabs/TabPanel.vue'
import Tabs from '../../../../ui/Tabs/Tabs.vue'
import { choose, density, looks, missedText, theme, wanted } from '../appearance'
import { phone } from '../screen'
import { darkNow } from './dark'
import { handoff } from './handoff'
import LiveView from './LiveView.vue'
import { headingOf, useLetters } from './letters'
import { groundOf } from './presets'
import { useViews, views } from './views'
import { titleOf as nameOf } from '../appearance'
import { words } from './words'

const route = useRoute()
const router = useRouter()
const { view, path } = useViews()

const widths = [{ value: 'desktop', label: 'Desktop' }, { value: 'phone', label: 'Phone' }] as const
const width = computed({
  // On a phone the pictures are phones, unless somebody wants to see it otherwise.
  get: () => (route.query['width'] ?? (phone.value ? 'phone' : 'desktop')) === 'phone' ? 'phone' : 'desktop',
  set: (value) => void router.replace({ query: { ...route.query, width: value } }),
})
const themes = [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] as const
const shade = computed({ get: () => (darkNow.value ? 'dark' : 'light'), set: (value) => choose({ theme: value }) })

// Pressed counts at once, for the text and the way on as well; the site itself changes a moment later, when the
// files of the look are here.
const picked = computed({ get: () => wanted.value, set: (look) => choose({ look }) })
const chosen = computed(() => looks.find((look) => look.preset === picked.value) ?? looks[0]!)
// The page of the look goes on where somebody is here: the same view, as wide.
const closer = (beside?: string) => ({ path: `/looks/${chosen.value.preset}`, query: { view: route.query['view'], width: width.value, with: beside } })
const others = computed(() => looks.filter(({ preset }) => preset !== chosen.value.preset).map(({ preset }) => ({ label: nameOf(preset), to: closer(preset) })))
const said = computed(() => words[chosen.value.preset])
const text = computed(() => handoff(chosen.value, { density: density.value }))
const whole = ref(false)
// Every name in the letters of its look: the applications have fetched them, so they cost nothing.
const letters = useLetters(looks.map((look) => look.preset))
</script>

<template>
  <article class="looks">
    <header>
      <h1>Looks</h1>
      <p>One application, eight looks, all of them running. Choose one and this site takes it on.</p>
    </header>
    <div class="tools">
      <Tabs id="look-view" v-model="view" :items="views.map(({ value, label }) => ({ value, label }))" label="View to compare" />
      <div class="set">
        <SegmentedControl v-model="width" label="Width" :options="widths" />
        <SegmentedControl v-model="shade" label="Theme" :options="themes" />
      </div>
    </div>

    <TabPanel tabs="look-view" :value="view">
    <div class="wall" role="radiogroup" aria-label="Look" :data-width="width">
      <div v-for="look in looks" :key="look.preset" class="look">
        <LiveView class="picture" :look="look.preset" :path="path" :theme="theme" :density="density" :width="width === 'phone' ? 390 : 1120" :ground="groundOf(look.preset)" @told.once="letters.load" />
        <!-- A press on the look an application brought along keeps it: no radio says `change` then. -->
        <input :id="`look-${look.preset}`" v-model="picked" class="ui-visually-hidden" type="radio" name="look" :value="look.preset" :aria-describedby="`for-${look.preset}`" @click="picked === look.preset && choose({ look: look.preset })">
        <label :for="`look-${look.preset}`" :style="letters.ready.value ? headingOf(look.preset) : undefined">{{ nameOf(look.preset) }}<Icon v-if="look.preset === picked" name="check" size="sm" /></label>
        <p :id="`for-${look.preset}`">{{ width === 'phone' ? words[look.preset]?.short ?? look.suits : look.suits }}</p>
      </div>
    </div>
    </TabPanel>

    <section class="chosen" aria-labelledby="chosen">
      <div class="what">
        <h2 id="chosen">{{ nameOf(chosen.preset) }}</h2>
        <p v-if="missedText" class="missed" role="alert">{{ missedText }}</p>
        <p v-if="said">{{ said.decision }}</p>
      </div>
      <div class="hand">
        <pre :data-whole="whole || undefined" :tabindex="whole ? 0 : undefined" aria-label="Instruction for a coding agent">{{ whole ? text : text.replaceAll('\n\n', '\n') }}</pre>
        <button type="button" class="more" :aria-expanded="whole" @click="whole = !whole">{{ whole ? 'Show less' : 'Show all of it' }}</button>
      </div>
      <div class="actions">
        <Button variant="primary" :to="closer()">Look closer at {{ nameOf(chosen.preset) }}</Button>
        <Menu :label="`Compare ${nameOf(chosen.preset)} with`" :items="others">
          <template #trigger="{ toggle, expanded }"><Button class="compare" v-bind="expanded" :label="phone ? `Compare ${nameOf(chosen.preset)} with another look` : undefined" @click="toggle"><template #icon><Icon name="columns-2" /></template><template v-if="!phone" #default>Compare with another</template></Button></template>
        </Menu>
        <CopyButton size="md" variant="secondary" :value="text" :icon-only="phone" :label="`Copy the ${nameOf(chosen.preset)} instruction`" />
      </div>
    </section>
  </article>
</template>

<style scoped>
.looks { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); }
header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 var(--ui-space-4); }
h1 { font-size: var(--ui-text-2xl); }
header p { color: var(--ui-muted); }
.tools { margin-block-end: var(--ui-space-1); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2) var(--ui-space-4); }
.tools > :first-child { min-width: 0; }
.set { display: flex; gap: var(--ui-space-3); }
/* Side by side they never lack room: as wide as their words, or the box around them would count too little. */
.tools > .set > .ui-segmented { width: max-content; min-width: max-content; }

.wall { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--ui-space-3) var(--ui-space-5); }
.look { position: relative; display: grid; align-content: start; min-width: 0; }
.picture { aspect-ratio: 16 / 9; border: var(--ui-border-width) solid var(--ui-border); border-radius: min(var(--ui-radius-card), 0.625rem); }
.wall[data-width="phone"] { grid-template-columns: repeat(8, minmax(0, 1fr)); gap: var(--ui-space-4); }
.wall[data-width="phone"] .picture { aspect-ratio: 39 / 84; }
label { display: inline-flex; align-items: center; gap: var(--ui-space-1); margin-block-start: var(--ui-space-1); font-size: var(--ui-text-lg); cursor: pointer; }
/* The whole card is the label. */
label::after { content: ""; position: absolute; inset: 0; }
.look p { color: var(--ui-muted); font-size: var(--ui-text-sm); line-height: 1.4; }
@media (hover: hover) { .look:hover .picture { border-color: var(--ui-accent); } }
.look:has(:checked) .picture { border-color: var(--ui-accent); outline: 2px solid var(--ui-accent); }
.look:has(:focus-visible) .picture { outline: 2px solid var(--ui-focus); outline-offset: var(--ui-space-1); }

.chosen {
  position: sticky;
  inset-block-end: 0;
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 5fr) auto;
  gap: var(--ui-space-6);
  padding-block: var(--ui-space-3);
  border-block-start: var(--ui-border-width) solid var(--ui-border);
  background: var(--ui-bg);
}
h2 { font-size: var(--ui-text-lg); }
.missed { color: var(--ui-danger); }
.what p { margin-block-start: var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
.hand { position: relative; min-width: 0; }
pre { margin: 0; max-height: calc(3 * 1.5 * var(--ui-text-xs)); overflow: hidden; color: var(--ui-ink-2); font-size: var(--ui-text-xs); line-height: 1.5; white-space: pre-wrap; }
pre[data-whole] { max-height: 40dvh; overflow: auto; }
.more { min-height: 1.5rem; padding: 0; border: 0; background: none; color: var(--ui-accent); font-size: var(--ui-text-xs); text-decoration: underline; text-underline-offset: 0.15em; }
@media (pointer: coarse) { .more { min-height: var(--ui-touch-min); } }
.actions { display: grid; align-content: start; justify-items: stretch; gap: var(--ui-space-2); }

@media (max-width: 64rem) {
  .wall { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wall[data-width="phone"] { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .chosen { position: static; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-3); }
}
/* What to do next stays within reach of the thumb while one look after the other is tried. */
@media (max-width: 48rem) {
  .chosen { display: contents; }
  .what { margin-block-start: var(--ui-space-4); }
  .actions { position: sticky; inset-block-end: 0; grid-template-columns: minmax(0, 1fr) auto auto; margin-inline: calc(-1 * var(--site-edge)); padding: var(--ui-space-3) var(--site-edge) max(var(--ui-space-3), env(safe-area-inset-bottom)); border-block-start: var(--ui-border-width) solid var(--ui-border); background: var(--ui-bg); }
}
@media (max-width: 40rem) {
  .wall, .wall[data-width="phone"] { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-4) var(--ui-space-3); }
}
</style>
