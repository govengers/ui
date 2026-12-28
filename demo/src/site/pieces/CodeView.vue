<script setup lang="ts">
// A piece of code: coloured, copied by a press, long ones folded to their first lines.
import { computed, ref } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { textOf } from './code'
import './code.css'

const props = withDefaults(defineProps<{
  /** Coloured by the build, or by `rewrite`. */
  html: string
  /** What it is, for the clipboard button and a screen reader: "Copy the code of ...". */
  label: string
  /** What is copied, when that is more than what is shown. */
  copied?: string | undefined
  /** What shows once it is opened, when that is more: the file around a template. */
  whole?: string | undefined
  /** So many lines show until somebody wants all. */
  peek?: number
}>(), { copied: undefined, whole: undefined, peek: 0 })

const open = ref(false)
const all = computed(() => props.whole ?? props.html)
const lines = computed(() => all.value.split('\n').length)
/** Folding away one or two lines costs more than it saves. */
const folds = computed(() => props.peek > 0 && lines.value > props.peek + 2)
const shown = computed(() => (!folds.value ? props.html : open.value ? all.value : props.html.split('\n').slice(0, props.peek).join('\n')))
const text = computed(() => textOf(props.copied ?? props.html))
</script>

<template>
  <div class="view" :data-folded="(folds && !open) || undefined">
    <CopyButton class="copy" :value="`${text}\n`" :label="label" icon-only />
    <!-- eslint-disable-next-line vue/no-v-html: made from this repository's own files while the site is built -->
    <pre class="site-code" tabindex="0" :aria-label="label.replace(/^Copy /, '')"><code v-html="shown" /></pre>
    <Button v-if="folds" class="more" size="sm" variant="ghost" :aria-expanded="open" @click="open = !open">{{ open ? 'Show less' : `Show all ${lines} lines` }}</Button>
  </div>
</template>

<style scoped>
.view { position: relative; min-width: 0; }
pre { overflow: auto; max-height: var(--code-most, none); padding: var(--ui-space-4); padding-inline-end: var(--ui-space-12); }
pre:focus-visible { outline-offset: -2px; }
.copy { position: absolute; inset-block-start: var(--ui-space-2); inset-inline-end: var(--ui-space-2); z-index: 1; background: var(--ui-bg); border-radius: var(--ui-radius-button); }
.view[data-folded] pre { padding-block-end: var(--ui-space-1); }
.more { margin: 0 0 var(--ui-space-2) var(--ui-space-1); }
</style>
