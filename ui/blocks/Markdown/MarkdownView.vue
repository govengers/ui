<script setup lang="ts">
// MarkdownView: renders markdown from a prop as sanitised HTML (markdown.ts: marked, then
// DOMPurify). Block by block, so that a text which grows keeps the selection and the focus in what
// stands above. What the HTML cannot do by itself is finish.ts. The source is a prop, never a slot.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CopyButton from '../../CopyButton/CopyButton.vue'
import { useFinish, type MarkdownPicture } from './finish'
import { createMarkdownRenderer } from './markdown'

const props = withDefaults(defineProps<{
  source: string
  /** The level the highest heading of the text takes: one under the heading it stands under. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6 | undefined
  /** Who is meant by an @: `{ ada: 'Ada Winterfeld' }`. An @ that is not in it stays as it is. */
  names?: Readonly<Record<string, string>> | undefined
  /** The text is still being written: what is open at its end is closed. */
  streaming?: boolean | undefined
  /** Its tasks can be ticked: `task` says which. */
  editable?: boolean | undefined
  /** Its pictures can be opened: `picture` says which, and which others there are. */
  enlarge?: boolean | undefined
}>(), { headingLevel: 3 })

const emit = defineEmits<{
  /** A task was pressed; `setTask(source, index, done)` writes it into the text. */
  task: [index: number, done: boolean]
  /** A picture was pressed: its id and all of them, for a Lightbox. */
  picture: [id: string, pictures: MarkdownPicture[]]
}>()

const { t } = useI18n()
const root = ref<HTMLElement | null>(null)
const notes = computed(() => ({ note: t('ui.noteNote'), tip: t('ui.noteTip'), important: t('ui.noteImportant'), warning: t('ui.noteWarning'), caution: t('ui.noteCaution') }))
const blocks = computed(() => render.blocks(props.source, { headingLevel: props.headingLevel, names: props.names, streaming: props.streaming, notes: notes.value }))
const { copies, onClick } = useFinish(root, {
  blocks: () => blocks.value,
  editable: () => props.editable === true,
  task: (index, done) => emit('task', index, done),
  opens: () => props.enlarge === true,
  open: (id, pictures) => emit('picture', id, pictures),
  openName: (name) => (name === '' ? t('ui.openPicture') : t('ui.openPictureOf', { name })),
})
</script>

<script lang="ts">
// One renderer per app, bound to the browser window (none under SSR: escaped text). A project
// that shows images from a storage host adds its origin here: { imageHosts: ['https://files.example'] }.
const render = createMarkdownRenderer(typeof window === 'undefined' ? undefined : window)

export type { MarkdownPicture } from './finish'
</script>

<template>
  <div ref="root" class="ui-markdown" :aria-busy="streaming || undefined" @click="onClick">
    <div v-for="(html, index) in blocks" :key="index" class="ui-markdown__block" v-html="html" />
    <Teleport v-for="{ key, place, code } in copies" :key="key" :to="place"><CopyButton :value="code" :label="t('ui.copyCode')" icon-only /></Teleport>
  </div>
</template>

<style scoped src="./markdown.css"></style>
