<script setup lang="ts">
// What another version of a document says differently, clause by clause: the old words struck, the new
// ones beside them. What was taken out has no place on the page any more.
import { useI18n } from 'vue-i18n'
import type { DeskItem } from '../world'
import PlaceRow from './PlaceRow.vue'

defineProps<{ changes: NonNullable<DeskItem['changes']> }>()
defineEmits<{ shown: [] }>()
const { t } = useI18n()
</script>

<template>
  <div>
    <h3>{{ t('documents.desk.changes.title', { n: changes.list.length, from: changes.from }, changes.list.length) }}</h3>
    <ol>
      <li v-for="change in changes.list" :key="change.id">
        <PlaceRow :block="change.kind === 'removed' ? null : change.block" :label="t('documents.desk.showOnPage', { field: change.heading })" @shown="$emit('shown')">
          <span class="heading">{{ change.heading }}</span>
          <span class="words">
            <template v-if="change.kind !== 'changed'">{{ t(`documents.desk.changes.${change.kind}`) }} </template>
            {{ change.lead }} <del v-if="change.before">{{ change.before }}</del> <ins v-if="change.after">{{ change.after }}</ins> {{ change.tail }}
          </span>
        </PlaceRow>
      </li>
    </ol>
  </div>
</template>

<style scoped>
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); }
ol { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.heading { display: block; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.words { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; text-wrap: pretty; }
del { color: var(--ui-muted); }
ins { font-weight: 600; text-decoration: none; }
</style>
