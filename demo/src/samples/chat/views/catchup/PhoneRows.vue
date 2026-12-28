<script setup lang="ts">
// The list of the start view on a phone: a row that waits is pulled aside, to the right to be done with
// it, to the left to have it back in an hour. A press opens the conversation as a screen of its own.
import { computed, nextTick, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { ItemGroup } from '../../../../../../ui/ItemList/items'
import Skeleton from '../../../../../../ui/Skeleton/Skeleton.vue'
import SwipeRow, { type SwipeAction } from '../../../../../../ui/SwipeRow/SwipeRow.vue'
import { laterTimes } from '../../derive/later'
import type { Loading } from '../../server'
import type { Id } from '../../types'
import { useWords } from '../../words'
import EntryRow from './EntryRow.vue'
import type { Row } from './lines'
import type { Triage } from './triage'

const props = defineProps<{ groups: readonly ItemGroup<Row>[]; triage: Triage; loading: Loading }>()
const { t } = useI18n()
const words = useWords()
const shown = computed(() => props.groups.filter(({ items, empty }) => items.length > 0 || empty))
const done = (id: Id): SwipeAction => ({ label: t('chat.item.done'), icon: 'check', action: 'finishItem', run: () => props.triage.finish(id) })
const hour = (id: Id): SwipeAction => ({ label: t('chat.item.hour'), icon: 'clock', action: 'snoozeItem', run: () => props.triage.snooze(id, laterTimes(words.now())[0]!.at) })
const root = useTemplateRef<HTMLElement>('root')
defineSlots<{ groupEnd?: (scope: { group: ItemGroup<Row> }) => unknown }>()
defineExpose({
  /** Back from a conversation: on the row it was opened from. */
  async focus(id: Id | undefined): Promise<void> {
    await nextTick()
    root.value?.querySelector<HTMLElement>(`[data-row="${id}"]`)?.focus()
  },
})
</script>

<template>
  <div ref="root" class="phone" :aria-busy="loading.state.value === 'loading' || undefined">
    <Banner v-if="loading.state.value === 'failed'" variant="danger" class="told">{{ t('chat.catchUp.failed') }}<template #action><Button size="sm" @click="loading.retry">{{ t('ui.retry') }}</Button></template></Banner>
    <Skeleton v-if="loading.state.value === 'loading'" class="coming" shape="row" :count="5" />
    <component :is="group.folds ? 'details' : 'section'" v-for="group in shown" v-else :key="group.id" class="group">
      <summary v-if="group.folds"><Icon name="chevron-right" size="sm" />{{ group.label }}</summary>
      <h2 v-else-if="group.label">{{ group.label }}</h2>
      <p v-if="group.items.length === 0">{{ group.empty }}</p>
      <TransitionGroup name="ui-list" tag="ul">
        <template v-for="row in group.items" :key="row.id">
          <SwipeRow v-if="group.id === 'waiting'" class="pulled" :label="row.title" :right="done(row.id)" :left="hour(row.id)">
            <EntryRow :row="row" timeless @press="triage.choose(row.id)" />
            <template #end><time :datetime="row.at">{{ row.end }}</time></template>
          </SwipeRow>
          <li v-else><EntryRow :row="row" @press="triage.choose(row.id)" /></li>
        </template>
      </TransitionGroup>
      <slot name="groupEnd" :group="group" />
    </component>
  </div>
</template>

<style scoped>
.phone { padding: var(--ui-space-3) var(--ui-space-2) var(--ui-space-6); }
.told { margin: 0 var(--ui-space-2) var(--ui-space-3); }
.coming { padding: var(--ui-space-3); }
.group + .group { margin-block-start: var(--ui-space-5); }
h2, summary, p { margin: 0; padding-inline: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
h2 { margin-block-end: var(--ui-space-1); font-family: inherit; font-weight: var(--ui-weight-medium); letter-spacing: normal; }
ul { position: relative; margin: 0; padding: 0; list-style: none; }
li { width: 100%; }
/* A row is pulled aside; the link in it reaches to the edges of the row. */
.pulled { --ui-swipe-row-ground: var(--ui-bg); }
.pulled :deep([data-row]) { margin: calc(var(--ui-space-3) * -1) 0 calc(var(--ui-space-3) * -1) calc(var(--ui-space-3) * -1); padding-inline-end: 0; }
time { color: var(--ui-muted); font-size: var(--ui-text-xs); font-variant-numeric: tabular-nums; line-height: var(--ui-leading-tight); }
summary { display: flex; align-items: center; gap: var(--ui-space-2); min-height: var(--ui-touch-min); list-style: none; cursor: pointer; }
summary::-webkit-details-marker { display: none; }
summary :deep(.ui-icon) { transition: rotate var(--ui-duration-fast) var(--ui-ease); }
[open] > summary :deep(.ui-icon) { rotate: 90deg; }
</style>
