<script setup lang="ts">
// Words of two versions: removed ones struck through, added ones underlined, each with a word in front
// for whoever hears them. Never by colour alone.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Segment } from './diff'

/** The space around a word is not marked, except where it is all that changed. */
const pieces = (text: string): readonly string[] => /^(\s*)(\S[^]*?)(\s*)$/.exec(text)?.slice(1) ?? ['', text, '']

const props = defineProps<{ words: readonly Segment[] }>()
const { t } = useI18n()
const parts = computed(() => props.words.map(({ kind, text }) => ({ kind, pieces: pieces(text) })))
const tags = { removed: 'del', added: 'ins' } as const
</script>

<template>
  <template v-for="({ kind, pieces: [lead, text, rest] }, index) in parts" :key="index">{{ lead }}<template v-if="kind === 'same'">{{ text }}</template><component :is="tags[kind]" v-else class="ui-diff-mark"><span class="ui-visually-hidden">{{ t(kind === 'removed' ? 'ui.diffRemoved' : 'ui.diffAdded') }}: </span>{{ text }}</component>{{ rest }}</template>
</template>

<style scoped>
.ui-diff-mark { padding: 0.05em 0.15em; margin-inline: -0.1em; border-radius: var(--ui-radius-sm); color: var(--ui-ink); box-decoration-break: clone; -webkit-box-decoration-break: clone; }
/* The old word and the new one do not run into each other. */
del.ui-diff-mark + ins.ui-diff-mark { margin-inline-start: 0.2em; }
del.ui-diff-mark { --_mark: var(--_out, var(--ui-danger)); background: color-mix(in srgb, var(--_mark) 24%, transparent); text-decoration-line: line-through; text-decoration-color: var(--_mark); text-decoration-thickness: 1px; }
ins.ui-diff-mark { --_mark: var(--_in, var(--ui-success)); background: color-mix(in srgb, var(--_mark) 24%, transparent); text-decoration-line: underline; text-decoration-color: var(--_mark); text-decoration-thickness: 2px; text-underline-offset: 0.2em; }
</style>
