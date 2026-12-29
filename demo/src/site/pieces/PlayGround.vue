<script setup lang="ts">
// The stage of a piece with its props beside its code: what is set on the left stands on the stage and
// in the code on the right. The address keeps all of it, so a link shows what somebody saw.
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import CodeView from './CodeView.vue'
import PieceStage from './PieceStage.vue'
import PropControls from './PropControls.vue'
import { looks } from '../appearance'
import { phone } from '../screen'
import { aroundOf, commandFor, pastedOf, rewrite, wholeOf } from './code'
import { hearTurned, propsIn, sayTurned } from './stage-frame'
import type { PageModule } from './types'

const props = defineProps<{ page: PageModule }>()
const piece = computed(() => props.page.piece)
const example = computed(() => props.page.examples[0])

/** What a field can set: not what the example binds to its own state, nor what it cannot answer. */
const controls = computed(() => piece.value.props.filter(({ kind, name, of, still }) => kind !== 'other' && !still && name !== 'modelValue' && (of === undefined || of === piece.value.name)))

const route = useRoute()
const router = useRouter()
/** Between two pieces the address is already that of the next one: nothing of this one belongs into it, and nothing in it is meant for this one. */
const mine = (): boolean => route.path.replace(/\/$/, '') === `/${piece.value.path}`
const word = (name: string): string => String(route.query[name] ?? '')
const setIn = (): Record<string, unknown> => Object.fromEntries(Object.entries(propsIn(word('props'))).filter(([name]) => controls.value.some(prop => prop.name === name)))
const partIn = (): 'template' | 'file' => (word('code') === 'file' ? 'file' : 'template')
const turnedIn = () => hearTurned(word('stage'), looks.map(({ preset }) => preset))

const set = ref(setIn())
const turned = ref(turnedIn())
const last = ref<string>()
const part = ref(partIn())
function reset(): void { set.value = {}; last.value = undefined }
const said = computed(() => ({ stage: sayTurned(turned.value), props: Object.keys(set.value).length > 0 ? JSON.stringify(set.value) : '', code: part.value === 'file' ? 'file' : '' }))
/** Another piece: its own props, or those of the address Back leads to. A look or a width stays, to compare. */
watch(() => piece.value.path, () => {
  reset()
  set.value = setIn()
  part.value = partIn()
  if (word('stage')) turned.value = turnedIn()
})
/** Back on the same piece, or a link to it: what the address says stands on the stage. What was written there by the stage itself is no news. */
watch(() => ['props', 'stage', 'code'].map(word).join(' '), () => {
  if (!mine() || Object.entries(said.value).every(([name, value]) => word(name) === value)) return
  last.value = undefined
  set.value = setIn()
  part.value = partIn()
  turned.value = turnedIn()
}, { flush: 'sync' })
watch([said, () => piece.value.path], () => {
  if (!mine() || Object.entries(said.value).every(([name, value]) => word(name) === value)) return
  const { stage: _stage, props: _props, code: _code, ...others } = route.query
  // The part of the page in the address was for arriving: with it the page would jump there again.
  void router.replace({ query: { ...others, ...Object.fromEntries(Object.entries(said.value).filter(([, value]) => value !== '')) } })
}, { flush: 'post' })
const template = computed(() => (piece.value.target ? rewrite(piece.value.target, set.value, controls.value, last.value) : example.value?.template ?? ''))
const code = computed(() => (part.value === 'file' && example.value ? wholeOf(example.value, template.value) : template.value))
/** Whoever takes the file takes along what it says it needs. */
const pasted = computed(() => (part.value === 'file' && example.value ? pastedOf(piece.value.name, example.value, template.value) : undefined))
const more = computed(() => Boolean(example.value?.script || example.value?.style))
</script>

<template>
  <section aria-labelledby="live">
    <p class="what"><strong id="live">{{ example?.title || piece.name }}</strong></p>
    <p v-if="example?.plays" class="what">Messages, uploads and answers are played in this browser. Nothing is sent.</p>
    <div class="play">
      <PieceStage v-model:turned="turned" :entry="piece" :title="`${piece.name}: ${example?.title ?? 'example'}`" :set="set" :moves="Boolean(piece.motion)" :speaks="piece.messages.length > 1" @reset="reset" />
      <!-- The example of a whole page is the page: its own files stand under "Copy it". -->
      <div v-if="piece.tier !== 'page'" class="below" :data-controls="(piece.target && controls.length > 0) || undefined">
        <PropControls v-if="piece.target && controls.length > 0" class="controls" :props="controls" :target="piece.target" v-model="set" @changed="name => (last = name)" />
        <div class="code">
          <SegmentedControl v-if="more" v-model="part" class="part" size="sm" label="Code to show" :options="[{ value: 'template', label: 'Template' }, { value: 'file', label: 'Whole file' }]" />
          <CodeView :html="code" :label="`Copy the code of ${piece.name}`" :peek="phone ? 8 : 0" :copied="pasted" :needs="example ? commandFor(piece.name, example) : undefined" :around="example ? aroundOf(example) : undefined" />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.what { margin-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); text-wrap: pretty; }
.what strong { margin-inline-end: var(--ui-space-2); color: var(--ui-ink); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.play { container-type: inline-size; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; background: var(--ui-surface); }
.below { border-block-start: var(--ui-border-width) solid var(--ui-border); }
.controls, .code { max-height: 24rem; overflow-y: auto; }
/* The code scrolls, what it needs beside it stays under it in sight. */
.code { position: relative; display: flex; flex-direction: column; background: var(--ui-bg); }
.code > .view { min-height: 0; grid-template-rows: minmax(0, 1fr) auto; }
.part { margin: var(--ui-space-2) 0 calc(-1 * var(--ui-space-2)) var(--ui-space-4); }
@container (min-width: 44rem) {
  .below[data-controls] { display: grid; grid-template-columns: minmax(16rem, 2fr) minmax(0, 3fr); }
  .below[data-controls] .code { border-inline-start: var(--ui-border-width) solid var(--ui-border); }
}
@container (max-width: 43.99rem) {
  /* On a phone the page scrolls, not a box in it. */
  .controls, .code { max-height: none; }
  .below[data-controls] .code { border-block-start: var(--ui-border-width) solid var(--ui-border); }
}
</style>
