<script setup lang="ts">
// A piece of code: coloured, copied by a press, long ones folded to their first lines. The button stands
// beside the code, never on it: long lines run on under whatever lies over them.
import { computed, ref } from 'vue'
import Button from '../../../../ui/Button/Button.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import { inLines, textOf } from './code'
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
  /** Only a line that says how much there is, until somebody wants it. */
  closed?: boolean
  /** The command that brings what the whole file imports and the piece alone does not. */
  needs?: string | undefined
  /** What it expects of the application around it. */
  around?: string | undefined
}>(), { copied: undefined, whole: undefined, peek: 0, needs: undefined, around: undefined })

const open = ref(false)
const all = computed(() => props.whole ?? props.html)
const lines = computed(() => all.value.split('\n').length)
/** Folding away one or two lines costs more than it saves. */
const folds = computed(() => !props.closed && props.peek > 0 && lines.value > props.peek + 2)
const shown = computed(() => (props.closed ? all.value : !folds.value ? props.html : open.value ? all.value : props.html.split('\n').slice(0, props.peek).join('\n')))
const text = computed(() => textOf(props.copied ?? props.html))
</script>

<template>
  <div class="view" :data-folded="(folds && !open) || undefined" :data-closed="closed || undefined">
    <Button v-if="closed" class="more" size="sm" variant="ghost" :aria-expanded="open" @click="open = !open">{{ open ? 'Hide the code' : `Show the code, ${lines} lines` }}</Button>
    <!-- eslint-disable-next-line vue/no-v-html: made from this repository's own files while the site is built -->
    <pre v-if="!closed || open" class="site-code" tabindex="0" :aria-label="label.replace(/^Copy /, '')"><code v-html="inLines(shown)" /></pre>
    <CopyButton class="copy" :value="`${text}\n`" :label="label" icon-only />
    <p v-if="(needs || around) && (open || !closed)" class="needs"><template v-if="needs">What it imports comes with <code>{{ needs }}</code><CopyButton :value="needs" label="Copy the command" icon-only size="sm" /></template><span v-if="around">{{ around }}</span></p>
    <Button v-if="folds" class="more" size="sm" variant="ghost" :aria-expanded="open" @click="open = !open">{{ open ? 'Show less' : `Show all ${lines} lines` }}</Button>
  </div>
</template>

<style scoped>
.view { display: grid; grid-template-columns: minmax(0, 1fr) auto; min-width: 0; }
pre { overflow: auto; max-height: var(--code-most, none); padding: var(--ui-space-4); padding-inline-end: var(--ui-space-2); }
pre:focus-visible { outline-offset: -2px; }
.copy { align-self: start; margin: var(--ui-space-2) var(--ui-space-2) 0 0; }
.needs { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-1) var(--ui-space-2); padding: var(--ui-space-1) var(--ui-space-2) var(--ui-space-1) var(--ui-space-4); border-block-start: var(--ui-border-width) solid var(--ui-divider); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.needs code { min-width: 0; color: var(--ui-ink); overflow-wrap: anywhere; }
.view[data-folded] pre { padding-block-end: var(--ui-space-1); }
.more { grid-column: 1 / -1; justify-self: start; margin: 0 0 var(--ui-space-2) var(--ui-space-1); }
.view[data-closed] .more { grid-column: 1; align-self: center; margin-block-end: 0; }
.view[data-closed] .copy { grid-area: 1 / 2; margin-block: var(--ui-space-1); }
.view[data-closed] pre { grid-column: 1 / -1; padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-4); }
/* Read, not edited: a long line goes round instead of out of sight, two signs further in than it began. */
pre { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
