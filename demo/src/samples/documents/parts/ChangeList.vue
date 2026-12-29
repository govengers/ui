<script setup lang="ts">
// What another version of a document says differently, clause by clause: the old words struck, the new
// ones beside them, and what it comes to. What was taken out has no place on the page any more.
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import type { Id } from '../model/types'
import { useWords } from '../words'
import type { Changes } from '../world'
import PlaceRow from './PlaceRow.vue'

const props = defineProps<{ document: Id; changes: Changes }>()
defineEmits<{ shown: [] }>()
const { t } = useI18n()
const words = useWords()
/** Both versions beside each other; what was taken out can only be read there. */
const compareAt = (change?: string): RouteLocationRaw => ({ name: 'compare', params: { id: props.document }, query: { from: props.changes.from, to: props.changes.to, ...(change === undefined ? {} : { change }) } })
</script>

<template>
  <div>
    <p v-if="changes.list.length === 0" class="none">{{ t('documents.parts.changes.none', { from: changes.from }) }}</p>
    <div v-else class="head">
      <h3>{{ t('documents.parts.changes.title', { n: changes.list.length, from: changes.from }, changes.list.length) }}</h3>
      <RouterLink :to="compareAt()">{{ t('documents.parts.changes.compare') }}</RouterLink>
    </div>
    <ol v-if="changes.list.length > 0">
      <li v-for="change in changes.list" :key="change.id">
        <PlaceRow :block="change.kind === 'removed' ? null : change.block" :to="compareAt(change.id)" :label="t(change.kind === 'removed' ? 'documents.parts.changes.compare' : 'documents.parts.showOnPage', { field: change.heading })" @shown="$emit('shown')">
          <span class="heading">{{ change.heading }}</span>
          <span v-for="({ before, after, lead, tail }, index) in change.places" :key="index" class="words">
            <template v-if="change.kind !== 'changed'">{{ t(`documents.parts.changes.${change.kind}`) }} </template>
            {{ lead }} <del v-if="before" :class="{ whole: change.kind === 'removed' }">{{ before }}</del> <ins v-if="after">{{ after }}</ins> {{ tail }}
          </span>
          <span v-if="change.effect" class="effect">{{ words.effect(change.effect) }}</span>
        </PlaceRow>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--ui-space-3); margin-block-end: var(--ui-space-1); }
.none { margin: 0; color: var(--ui-ink-2); }
h3 { margin: 0; font-size: var(--ui-text-md); }
a { flex: none; }
@media (pointer: coarse) { a { position: relative; } a::after { content: ''; position: absolute; inset: -.75rem -.5rem; } }
ol { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.heading { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.words { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; text-wrap: pretty; }
.effect { display: block; color: var(--ui-ink-2); }
del { color: var(--ui-muted); }
/* A clause that went is there to be read: the word in front of it says that it is gone. */
.whole { color: inherit; text-decoration: none; }
ins { font-weight: 600; text-decoration: none; }
</style>
