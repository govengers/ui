<script setup lang="ts">
// One example: what it shows, the thing itself, its code. A page gets a document of its own, because it
// answers to the width of the screen, and so does what answers to keys from anywhere; anything else
// stands here and follows the look of the site.
import { computed, defineAsyncComponent, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef } from 'vue'
import CodeView from './CodeView.vue'
import PieceStage from './PieceStage.vue'
import { aroundOf, commandFor, pastedOf, wholeOf } from './code'
import { provideOwnRouter } from './own-router'
import { whenNear } from './queue'
import { phone } from '../screen'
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
    <div class="around">
      <div ref="place" class="thing" :data-framed="framed || undefined" :data-untouched="!touched || undefined" @pointerdown.capture="touch" @keydown.capture="touch" @focusin.capture="touch">
        <PieceStage v-if="near && framed" :entry="entry" :example="index" :title="`${entry.name}: ${title}`" />
        <p v-else-if="failed" class="failed" role="alert">This example does not start. The console says why.</p>
        <component :is="view" v-else-if="near" />
      </div>
      <p class="led" role="status"><template v-if="led === '/'">In your application this link opens the page it names.</template><template v-else-if="led">In your application this link opens <code>{{ led }}</code>.</template></p>
      <CodeView class="written" :html="example.template" :copied="pastedOf(entry.name, example)" :whole="example.script || example.style ? wholeOf(example) : undefined" :needs="commandFor(entry.name, example)" :around="aroundOf(example)" :peek="3" :closed="phone" :label="`Copy the ${example.script || example.style ? 'whole file' : 'code'} of “${title}”`" />
    </div>
    <p v-if="example.demoOnly" class="note">It uses what only this site has: its server, its papers, its small helpers. In your project they are your own.</p>
  </section>
</template>

<style scoped>
.example { min-width: 0; }
h3 { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-lg); scroll-margin-block-start: var(--ui-space-4); }
/* Names no example has: the root of one gets the styles of this file, too. */
/* It stands on the page as in an application: many bring a card or a window of their own, and a box around that is one too many.
   What sticks in it goes under the bar of the site, not over it; what is too wide ends at the page, a ring of the focus does not. */
.around { isolation: isolate; margin-inline: calc(-1 * var(--ui-space-2)); padding-inline: var(--ui-space-2); overflow: clip; }
.thing { padding-block: var(--ui-space-1) var(--ui-space-5); }
/* Until it is there, or it would push what somebody jumped to further down. */
.thing:empty { min-height: 12rem; }
.thing[data-framed] { min-height: 30rem; padding: 0; margin-block-end: var(--ui-space-3); container-type: inline-size; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; }
.written { margin-block-end: 2px; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); background: var(--ui-surface); overflow: clip; }
.led:not(:empty) { margin-block-end: var(--ui-space-3); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.note, .failed { margin-block-start: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
