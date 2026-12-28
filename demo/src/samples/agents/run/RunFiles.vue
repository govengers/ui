<script setup lang="ts">
// The files a run has changed so far, with the lines that came and went; a press shows the lines themselves.
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Sheet from '../../../../../ui/Sheet/Sheet.vue'
import Diff from '../../../../../ui/blocks/Diff/Diff.vue'
import type { FileChange } from '../model'
import { textOf } from '../rules/texts'

const props = defineProps<{ files: readonly FileChange[]; title: string }>()
const { t } = useI18n()
const texts = computed(() => props.files.map((change) => ({ change, text: textOf(change) })))
const open = ref(false)
const layout = ref<'split' | 'unified'>('unified')
async function show(name: string): Promise<void> {
  open.value = true
  await nextTick()
  if (name !== props.files[0]?.name) document.getElementById(`file-${name}`)?.scrollIntoView({ block: 'start' })
}
</script>

<template>
  <section class="files">
    <h3>{{ t('agents.run.files') }}</h3>
    <ul>
      <li v-for="{ change: { name, added, removed }, text } in texts" :key="name">
        <component :is="text ? 'button' : 'div'" class="file" :type="text ? 'button' : undefined" :data-file="name" @click="text && show(name)">
          <span class="name">{{ name }}</span><span class="added" :aria-label="t('agents.desk.review.added', { n: added })">+{{ added }}</span><span class="removed" :aria-label="t('agents.desk.review.removed', { n: removed })">-{{ removed }}</span>
        </component>
      </li>
    </ul>
    <Sheet v-model="open" size="xl" :title="t('agents.run.files')" :description="title">
      <div class="diffs"><div v-for="{ change: { name }, text } in texts" :id="`file-${name}`" :key="name"><Diff v-if="text" v-model:layout="layout" kind="lines" :title="name" :before="text.before" :after="text.after" /></div></div>
    </Sheet>
  </section>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: minmax(0, 1fr) auto auto; font-family: var(--ui-font-mono); font-size: var(--ui-text-xs); }
li { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; }
.file { all: unset; box-sizing: border-box; display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: center; gap: var(--ui-space-3); min-block-size: var(--ui-control-h-sm); margin-inline: calc(-1 * var(--ui-space-2)); padding-inline: var(--ui-space-2); border-radius: var(--ui-radius-control); }
button.file { cursor: pointer; }
button.file:focus-visible { outline: 2px solid var(--ui-focus); }
@media (hover: hover) { button.file:hover { background: var(--ui-surface-2); } }
@media (pointer: coarse) { .file { min-block-size: var(--ui-touch-min); } }
.name { overflow-wrap: anywhere; }
.added, .removed { text-align: end; }
.added { color: var(--ui-success-ink); }
.removed { color: var(--ui-danger); }
.diffs { display: grid; gap: var(--ui-space-6); }
.diffs > * { scroll-margin-block-start: var(--ui-space-4); min-inline-size: 0; }
</style>
