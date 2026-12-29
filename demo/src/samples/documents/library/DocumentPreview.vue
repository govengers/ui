<script setup lang="ts">
// The document beside the list: its first page, what is known of it, and the way in.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useLive } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu, { type MenuItem } from '../../../../../ui/Menu/Menu.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { documentAt } from '../document/address'
import type { Id } from '../model/types'
import { typeMarks } from '../marks'
import { valueOf } from '../model/fields'
import PageThumb from '../parts/PageThumb.vue'
import { useWords } from '../words'
import { live, type ShownDocument } from '../world'
import { folderPlace } from './address'
import { keptFor, standing } from './facts'
import PreviewWait from './PreviewWait.vue'
import Standing from './Standing.vue'

const props = defineProps<{ id: Id; /** The row of the list, until the document itself is here. */ known?: ShownDocument | undefined; actions: (document: ShownDocument) => MenuItem[] }>()
const emit = defineEmits<{ /** It is here: a link can open one that is no row of the list. */ read: [document: ShownDocument]; open: [document: ShownDocument]; restore: [document: ShownDocument] }>()
const { t } = useI18n()
const words = useWords()
const route = useRoute()
const read = useLive(live['documents.item'], () => ({ id: props.id }))
const document = computed(() => (read.data.value?.id === props.id ? read.data.value : props.known))
watch(document, (now) => { if (now) emit('read', now) }, { immediate: true })

const facts = computed((): Description[] => {
  const shown = document.value
  if (shown === undefined) return []
  const fact = (key: string, value: string | null | undefined, more: Partial<Description> = {}): Description[] => (value ? [{ key, label: t(`documents.library.fact.${key}`), value, ...more }] : [])
  const next = valueOf(shown.fields, 'nextInspection')
  return [
    ...fact('state', standing(shown, t)?.text),
    ...fact('trashed', shown.trashedAt && words.value.since(shown.trashedAt)),
    ...fact('from', shown.fromFull),
    ...fact('amount', shown.amount === null ? null : words.value.money(shown.amount)),
    ...fact('number', shown.number, { copy: true }),
    // The page beside it may be a proposal for the time after.
    ...(shown.inForce === null ? fact('term', shown.endsOn && words.value.day(shown.endsOn)) : fact('inForce', t(`documents.library.${shown.endsOn === null ? 'inForce' : 'inForceUntil'}`, { n: shown.inForce, day: shown.endsOn && words.value.day(shown.endsOn) }), { to: documentAt(shown.id, { tab: 'versions', version: shown.inForce }) })),
    ...fact('next', next && words.value.day(next)),
    // The open one stands over the list.
    ...(shown.folder === route.params['folder'] ? [] : fact('folder', shown.path, shown.folder === null || shown.trashedAt !== null ? {} : { to: folderPlace(shown.folder, route.query, shown.id) })),
    ...fact('paper', shown.paperCopy),
    ...fact('kept', keptFor(shown, words.value, t)),
    ...fact('tags', shown.tags.join(', ')),
  ]
})
const about = computed(() => document.value && [t(document.value.type === null ? 'documents.words.type.none' : typeMarks[document.value.type].word), document.value.date && words.value.day(document.value.date)].filter(Boolean).join(', '))
</script>

<template>
  <template v-if="document">
    <PaneHead :title="document.title" :subtitle="about" />
    <button type="button" class="page" :aria-label="t('documents.library.openPage', { title: document.title })" @click="$emit('open', document)">
      <PageThumb :key="document.id" :document="document" />
      <span v-if="document.pages > 1" class="pages" aria-hidden="true">{{ t('documents.library.pageCount', { n: document.pages }, document.pages) }}</span>
    </button>
    <DescriptionList class="facts" :items="facts" beside>
      <template #value-state><Standing :document="document" /></template>
    </DescriptionList>
    <PaneFoot>
      <Button v-if="document.trashedAt" variant="primary" data-action="restoreDocuments" @click="$emit('restore', document)"><template #icon><Icon name="undo-2" /></template>{{ t('documents.library.restore') }}</Button>
      <Button v-else variant="primary" @click="$emit('open', document)">{{ t('documents.library.open') }}</Button>
      <Menu v-if="!document.trashedAt" :items="actions(document)" :label="t('documents.library.actions', { title: document.title })" />
    </PaneFoot>
  </template>
  <template v-else-if="read.error.value"><PaneHead :title="t('documents.library.preview')" /><EmptyState kind="not-found" /></template>
  <PreviewWait v-else />
</template>

<style scoped>
/* The upper part tells which paper it is. The rest of its height belongs to what is known of it. */
.page { position: relative; display: block; overflow: hidden; inline-size: 100%; max-block-size: 40dvh; margin-block-end: var(--ui-space-5); padding: 0; border: 0; background: none; cursor: pointer; box-shadow: var(--ui-shadow-sm); transition: box-shadow var(--ui-duration-fast) var(--ui-ease-out); }
@media (hover: hover) { .page:hover { box-shadow: var(--ui-shadow-md); } }
.pages { position: absolute; inset-block-end: var(--ui-space-2); inset-inline-end: var(--ui-space-2); padding: 0 var(--ui-space-2); border-radius: var(--ui-radius-badge); background: var(--ui-raised); color: var(--ui-ink-2); font-size: var(--ui-text-xs); line-height: 1.7; box-shadow: 0 0 0 1px var(--ui-raised-line); }
</style>
