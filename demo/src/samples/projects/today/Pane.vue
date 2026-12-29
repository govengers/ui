<script setup lang="ts">
// The frame of what stands beside the list: what it is about, who asks and in which words, the matter
// itself, and the answer at the foot. The foot keeps its place from one request to the next.
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import { useCut } from '../../../../../ui/fit'
import { to } from '../areas'
import type { Asked } from '../parts/asked'
import AskedBox from '../parts/Asked.vue'

defineProps<{ title: string; asked?: Asked | undefined; /** The issue it is about: its page is one press away. */ issue?: string | undefined }>()
const { t } = useI18n()
/** Where there may be nothing to press in it, the keys still have to reach the end of it. */
const scrolls = useCut(useTemplateRef<HTMLElement>('matter'), true)
</script>

<template>
  <article class="pane">
    <header>
      <h2 tabindex="-1">{{ title }}</h2>
      <Button v-if="issue && to('issue')" class="open" variant="ghost" size="sm" :to="to('issue', { params: { id: issue } })" :label="t('projects.issue.open')"><template #icon><Icon name="maximize" /></template></Button>
      <slot name="facts" />
    </header>
    <div ref="matter" class="matter" :tabindex="scrolls ? 0 : -1" :role="scrolls ? 'region' : undefined" :aria-label="scrolls ? title : undefined">
      <AskedBox v-if="asked" :asked="asked" />
      <slot />
    </div>
    <footer v-if="$slots.answer" data-toasts-above><slot name="answer" /></footer>
  </article>
</template>

<style scoped>
.pane { container: pane / inline-size; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; min-height: 0; height: 100%; }
header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--ui-space-2); padding: var(--ui-pane-p) var(--ui-pane-p) var(--ui-space-4); }
header > :not(h2, .open) { grid-column: 1 / -1; }
.open { align-self: start; }
h2 { font-size: var(--ui-text-xl); outline-offset: var(--ui-space-1); overflow-wrap: anywhere; }
.matter { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--ui-space-6); min-height: 0; padding: 0 var(--ui-pane-p) var(--ui-pane-p); overflow-y: auto; overscroll-behavior: contain; }
/* What is scrolled under the head shows an edge. */
@supports (animation-timeline: scroll()) {
  .matter { border-block-start: var(--ui-border-width) solid transparent; animation: edge 1ms linear both; animation-timeline: scroll(self); animation-range: 0 var(--ui-space-4); }
  @keyframes edge { to { border-color: var(--ui-divider); } }
}
footer { padding: var(--ui-space-4) var(--ui-pane-p) var(--ui-pane-p); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
/* Without height for three parts the head goes along, and only the answer stays. */
@media (max-height: 32rem), (max-height: 48rem) and (max-width: 40rem) {
  .pane { grid-template-rows: auto auto auto; overflow-y: auto; }
  .matter { overflow-y: visible; }
  footer { position: sticky; inset-block-end: 0; background: var(--ui-card-ground); }
}
</style>
