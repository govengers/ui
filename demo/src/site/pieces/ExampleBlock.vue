<script setup lang="ts">
// One example: what it shows, the thing itself, its code. A page gets a document of its own, because it
// answers to the width of the screen, and so does what answers to keys from anywhere; anything else
// stands here and follows the look of the site.
import { computed, defineAsyncComponent, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef } from 'vue'
import CodeView from './CodeView.vue'
import PieceStage from './PieceStage.vue'
import { commandFor, wholeOf } from './code'
import { provideOwnRouter } from './own-router'
import { whenNear } from './queue'
import './quiet'
import type { Entry, LiveExample } from './types'

const props = defineProps<{ entry: Entry; example: LiveExample; index: number; anchor: string }>()
const framed = computed(() => props.entry.tier === 'page' || props.example.alone)

const led = provideOwnRouter(`/${props.entry.path}`)

const place = ref<HTMLElement>()
const near = ref(false)
const failed = ref(false)
/** Until somebody is at work in it, it takes no focus and moves no page (quiet.ts). */
const touched = ref(false)
function touch(): void { touched.value = true }
const view = shallowRef(defineAsyncComponent(props.example.load))
let stop = (): void => {}
onMounted(() => { stop = whenNear(place.value!, () => { near.value = true }) })
onBeforeUnmount(() => stop())
onErrorCaptured(error => { console.error(error); failed.value = true; return false })
const title = computed(() => props.example.title || props.entry.name)
</script>

<template>
  <section class="example" :aria-labelledby="anchor">
    <h3 :id="anchor">{{ title }}</h3>
    <div class="frame">
      <div ref="place" class="place" :data-framed="framed || undefined" :data-wide="entry.wide || undefined" :data-untouched="!touched || undefined" @pointerdown.capture="touch" @keydown.capture="touch" @focusin.capture="touch">
        <PieceStage v-if="near && framed" :entry="entry" :example="index" :title="`${entry.name}: ${title}`" />
        <p v-else-if="failed" class="failed" role="alert">This example does not start. The console says why.</p>
        <component :is="view" v-else-if="near" />
      </div>
      <p class="led" role="status"><template v-if="led === '/'">In your application this link opens the page it names.</template><template v-else-if="led">In your application this link opens <code>{{ led }}</code>.</template></p>
      <CodeView class="code" :html="example.template" :copied="wholeOf(example)" :whole="example.script || example.style ? wholeOf(example) : undefined" :needs="commandFor(entry.name, example)" :peek="3" :label="`Copy the ${example.script || example.style ? 'whole file' : 'code'} of “${title}”`" />
    </div>
    <p v-if="example.demoOnly" class="note">It uses what only this site has: its server, its papers, its small helpers. In your project they are your own.</p>
  </section>
</template>

<style scoped>
.example { min-width: 0; }
h3 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-lg); scroll-margin-block-start: var(--ui-space-4); }
/* What sticks in an example goes under the bar of the site, not over it. */
.frame { isolation: isolate; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
.place { min-height: 7rem; padding: var(--ui-space-6) var(--ui-space-5); background: var(--ui-bg); }
/* A table lays itself out in columns from 48rem on: beside the contents there is just that much. */
.place[data-wide] { padding: var(--ui-space-4) var(--ui-space-3); }
.place[data-framed] { min-height: 30rem; padding: 0; container-type: inline-size; }
.code { border-block-start: var(--ui-border-width) solid var(--ui-border); background: var(--ui-surface); }
.led:not(:empty) { padding: var(--ui-space-3) var(--ui-space-5); border-block-start: var(--ui-border-width) solid var(--ui-border); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.note, .failed { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
@media (max-width: 48rem) { .place { padding-inline: var(--ui-space-4); } }
</style>

<style>
/* An example that brings a box of its own, a window or a sheet of paper: this one is the box, not a second one around it. */
.example .place:not([data-framed]):has(> .frame:not(.low)) { padding: 0; }
.example .place > .frame:not(.low) { max-inline-size: none; border: 0; border-radius: 0; }
</style>
