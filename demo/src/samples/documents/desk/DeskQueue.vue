<script setup lang="ts">
// The pile, in its two halves: what needs a decision by a day, and the post in the order it came.
import { computed, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Id } from '../model/types'
import type { DeskItem } from '../world'
import QueueRow from './QueueRow.vue'

const props = defineProps<{ items: readonly DeskItem[]; current?: Id | undefined; alone?: boolean }>()
defineEmits<{ choose: [] }>()
const { t } = useI18n()
const groups = computed(() => (['approve', 'file'] as const).map((task) => ({ task, items: props.items.filter((item) => item.task === task) })).filter(({ items }) => items.length > 0))

const list = useTemplateRef('list')
/** Whoever goes through the pile by keys sees where they are. */
function reveal(): void {
  list.value?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest' })
}
/** On its way out it is nothing to press or to read any more. */
const leave = (row: Element): void => row.setAttribute('inert', '')
onMounted(reveal)
watch(() => props.current, reveal, { flush: 'post' })
</script>

<template>
  <nav ref="list" class="queue" :aria-label="t('documents.desk.waiting')">
    <section v-for="group in groups" :key="group.task" :aria-labelledby="`queue-${group.task}`">
      <h2 :id="`queue-${group.task}`">{{ t(`documents.desk.${group.task}`) }}</h2>
      <TransitionGroup name="ui-list" tag="ul" @before-leave="leave">
        <li v-for="item in group.items" :key="item.document.id"><QueueRow :item="item" :current="item.document.id === current" :alone="alone" @click="$emit('choose')" /></li>
      </TransitionGroup>
    </section>
  </nav>
</template>

<style scoped>
.queue { display: grid; align-content: start; gap: var(--ui-space-4); }
h2 { padding: 0 var(--ui-space-3) var(--ui-space-1); color: var(--ui-ink-2); font-size: var(--ui-text-sm); font-weight: 600; }
ul { position: relative; display: grid; gap: 1px; margin: 0; padding: 0; list-style: none; }
li { inline-size: 100%; }
</style>
