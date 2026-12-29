<script setup lang="ts">
// What stands beside the list, the same for every entry: what it is about, who asks and in which words, the
// matter itself, and the answer at the foot, which keeps its place from one request to the next.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import PaneHead from '../../../../../ui/Panes/PaneHead.vue'
import { to } from '../areas'
import type { Asked } from '../parts/asked'
import AskedBox from '../parts/Asked.vue'
import { useShown } from './shown'

defineProps<{ title: string; asked?: Asked | undefined; /** The issue it is about: its page is one press away. */ issue?: string | undefined }>()
const { t } = useI18n()
/** It rises where the answered one stood; the head and the foot stay. */
const arrives = useShown().arrived()
</script>

<template>
  <PaneHead :title="title">
    <template v-if="issue && to('issue')" #actions><Button variant="ghost" :to="to('issue', { params: { id: issue } })" :label="t('projects.issue.open')"><template #icon><Icon name="maximize" /></template></Button></template>
  </PaneHead>
  <div class="matter" :data-arrives="arrives || undefined">
    <slot name="facts" />
    <AskedBox v-if="asked" :asked="asked" />
    <slot />
  </div>
  <PaneFoot v-if="$slots.answer"><slot name="answer" /></PaneFoot>
</template>

<style scoped>
.matter { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--ui-space-6); padding-block-end: var(--ui-space-6); }
/* The facts belong to the title over them. */
.matter > :first-child:not(:only-child) { margin-block-end: calc(-1 * var(--ui-space-2)); }
.matter[data-arrives] > * { animation: rise var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes rise { from { opacity: 0; translate: 0 var(--ui-travel); } }
</style>
