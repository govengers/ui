<script setup lang="ts">
// The stage of a piece with its props beside its code: what is set on the left stands on the stage and
// in the code on the right.
import { computed, ref, watch } from 'vue'
import SegmentedControl from '../../../../ui/SegmentedControl/SegmentedControl.vue'
import CodeView from './CodeView.vue'
import PieceStage from './PieceStage.vue'
import PropControls from './PropControls.vue'
import { rewrite, wholeOf } from './code'
import type { PageModule } from './types'

const props = defineProps<{ page: PageModule }>()
const piece = computed(() => props.page.piece)
const example = computed(() => props.page.examples[0])

const set = ref<Record<string, unknown>>({})
const last = ref<string>()
const part = ref<'template' | 'file'>('template')
watch(() => piece.value.path, () => { set.value = {}; last.value = undefined; part.value = 'template' })

/** What a field can set: not what the example binds to its own state. */
const controls = computed(() => piece.value.props.filter(({ kind, name, of }) => kind !== 'other' && name !== 'modelValue' && (of === undefined || of === piece.value.name)))
const template = computed(() => (piece.value.target ? rewrite(piece.value.target, set.value, controls.value, last.value) : example.value?.template ?? ''))
const code = computed(() => (part.value === 'file' && example.value ? wholeOf(example.value, template.value) : template.value))
const more = computed(() => Boolean(example.value?.script || example.value?.style))
</script>

<template>
  <section class="ground" :aria-label="`${piece.name}, live`">
    <PieceStage :entry="piece" :title="`${piece.name}: ${example?.title ?? 'example'}`" :set="set" :moves="Boolean(piece.motion)" :speaks="piece.messages.length > 0" />
    <!-- The example of a whole page is the page: its own files stand under "Copy it". -->
    <div v-if="piece.tier !== 'page'" class="below" :data-controls="(piece.target && controls.length > 0) || undefined">
      <PropControls v-if="piece.target && controls.length > 0" class="controls" :props="controls" :target="piece.target" v-model="set" @changed="name => (last = name)" />
      <div class="code">
        <SegmentedControl v-if="more" v-model="part" class="part" size="sm" label="Code to show" :options="[{ value: 'template', label: 'Template' }, { value: 'file', label: 'Whole file' }]" />
        <CodeView :html="code" :label="`Copy the code of ${piece.name}`" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.ground { container-type: inline-size; border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); overflow: clip; background: var(--ui-surface); }
.below { border-block-start: var(--ui-border-width) solid var(--ui-border); }
.controls, .code { --code-most: 24rem; max-height: 24rem; overflow-y: auto; }
.code { position: relative; background: var(--ui-bg); }
.part { margin: var(--ui-space-2) 0 calc(-1 * var(--ui-space-2)) var(--ui-space-4); }
@container (min-width: 44rem) {
  .below[data-controls] { display: grid; grid-template-columns: minmax(16rem, 2fr) minmax(0, 3fr); }
  .below[data-controls] .code { border-inline-start: var(--ui-border-width) solid var(--ui-border); }
}
@container (max-width: 43.99rem) {
  /* On a phone the page scrolls, not a box in it. */
  .controls { max-height: none; }
  .below[data-controls] .code { border-block-start: var(--ui-border-width) solid var(--ui-border); }
}
</style>
