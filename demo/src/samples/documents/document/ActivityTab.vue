<script setup lang="ts">
// What happened to the document, the last first. A note carries the number of its pin: pointing at one
// lights the other, and a press goes there.
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Activity from '../../../../../ui/blocks/Activity/Activity.vue'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import Button from '../../../../../ui/Button/Button.vue'
import type { Id } from '../model/types'
import { useCommand } from '../useCommand'
import { calls, type DocumentData, type ShownNote, type ShownVersion } from '../world'
import { documentAt } from './address'
import { useHistory } from './history'
import NoteForm from './NoteForm.vue'
import type { DraftNote } from './useDocument'

const props = defineProps<{ data: DocumentData; version: ShownVersion; link: MarkLink }>()
const draft = defineModel<DraftNote | undefined>('draft')
const emit = defineEmits<{ shown: [] }>()
const { t } = useI18n()
const router = useRouter()
const { run } = useCommand()
const entriesOf = useHistory()
const entries = computed(() => entriesOf(props.data.document.id, props.data.history, props.data.names))

/** The note an entry tells of: the one that made it, not the one that settled it. */
const noteOf = (entry: Id): ShownNote | undefined => props.data.notes.find(({ id }) => id === entry)
/** Its page may belong to another version: then that one comes up. */
async function show(note: ShownNote): Promise<void> {
  emit('shown')
  await router.replace(documentAt(props.data.document.id, { tab: 'activity', note: note.id, version: note.version === props.data.document.version ? undefined : note.version }))
  props.link.show(note.id)
}
const settle = ({ id, number }: ShownNote): Promise<boolean> => run({ text: t('documents.document.note.resolved', { n: number }), call: calls.resolveNote, params: { id }, body: undefined })
/** The form stays until the note stands in the list: the focus goes from one to the other. */
const added = ref<Id>()
watch(() => added.value !== undefined && noteOf(added.value) !== undefined, async (there) => {
  if (!there) return
  const id = added.value!
  added.value = undefined
  draft.value = undefined
  await nextTick()
  props.link.follow(id)
})
</script>

<template>
  <NoteForm v-if="draft" :model-value="draft.text" :document="data.document.id" :paper="version.paper" :draft="draft" @update:model-value="(text) => { draft = { ...draft!, text } }" @close="draft = undefined" @added="(id) => { added = id }" />
  <Activity :entries="entries" order="newest" :limit="12" :label="t('documents.document.tabs.activity')">
    <template #mark="{ entry }">
      <button v-if="noteOf(entry.id)" type="button" class="pin" v-bind="link.of(entry.id)" :data-settled="noteOf(entry.id)!.resolvedAt !== null || undefined" @click="show(noteOf(entry.id)!)">
        <span>{{ noteOf(entry.id)!.number }}</span><span class="ui-visually-hidden">, {{ t('documents.parts.showOnPage', { field: t('documents.document.note.title', { n: noteOf(entry.id)!.number }) }) }}</span>
      </button>
    </template>
    <template #text="{ entry }">
      <span :class="{ settled: noteOf(entry.id)?.resolvedAt }">{{ entry.text }}</span>
      <div v-if="noteOf(entry.id)?.resolvedAt === null" class="settle"><Button size="sm" variant="ghost" data-action="resolveNote" @click="settle(noteOf(entry.id)!)">{{ t('documents.document.note.resolve') }}</Button></div>
    </template>
  </Activity>
</template>

<style scoped>
/* The pin as it stands on the page. */
.pin { display: grid; place-items: center; inline-size: 1.5rem; block-size: 1.5rem; padding: 0; border: 0; border-radius: var(--ui-radius-pill); background: var(--ui-accent); color: var(--ui-on-accent); font: inherit; font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; cursor: pointer; }
.pin[data-settled] { background: var(--ui-surface-3); color: var(--ui-ink-2); }
/* Lit it keeps its ground: on that of the other lit entries nobody could read its number. */
.pin[data-mark-of][data-lit] { background: var(--ui-accent); color: var(--ui-on-accent); outline: 2px solid var(--ui-accent); outline-offset: 1px; box-shadow: none; }
.pin:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
@media (pointer: coarse) { .pin { position: relative; } .pin::after { content: ''; position: absolute; inset: -.625rem; } }
.settled { color: var(--ui-muted); }
/* Under what was said, its word on the same edge. */
.settle { margin-inline-start: calc(-1 * (var(--ui-space-3) + var(--ui-border-width))); }
</style>
