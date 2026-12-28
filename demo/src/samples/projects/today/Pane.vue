<script setup lang="ts">
// The frame of what stands beside the list: what it is about, who asks and in which words, the matter
// itself, and the answer at the foot. The foot keeps its place from one request to the next.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { to } from '../areas'
import Who from '../parts/Who.vue'
import { useWords } from '../words'

/** Who asks for what, since when, and what they wrote about it. */
export interface Asked { by: string; at: string; says: string; text?: string | undefined }
defineProps<{ title: string; asked?: Asked | undefined; /** The issue it is about: its page is one press away. */ issue?: string | undefined }>()
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <article class="pane">
    <header>
      <h2 tabindex="-1">{{ title }}</h2>
      <Button v-if="issue && to('issue')" class="open" variant="ghost" size="sm" :to="to('issue', { params: { id: issue } })" :label="t('projects.issue.open')"><template #icon><Icon name="maximize" /></template></Button>
      <slot name="facts" />
    </header>
    <div class="matter" tabindex="-1">
      <div v-if="asked" class="asked">
        <Who :id="asked.by" aria-hidden="true" />
        <p><strong>{{ asked.says }}</strong> <time :datetime="asked.at" :title="words.exact(asked.at)">{{ words.moment(asked.at) }}</time></p>
        <MarkdownView v-if="asked.text" :source="words.filled(asked.text)" />
      </div>
      <slot />
    </div>
    <footer v-if="$slots.answer"><slot name="answer" /></footer>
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
.asked { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; column-gap: var(--ui-space-3); row-gap: var(--ui-space-1); padding: var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-surface-2); }
/* The time goes under it where there is no room, and the face stays with the first line. */
.asked > p { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--ui-space-2); }
.asked > :last-child:not(p) { grid-column: 2; max-width: var(--ui-measure); }
strong { font-weight: var(--ui-weight-semibold); }
time { white-space: nowrap; color: var(--ui-muted); font-size: var(--ui-text-sm); }
footer { padding: var(--ui-space-4) var(--ui-pane-p) var(--ui-pane-p); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
</style>
