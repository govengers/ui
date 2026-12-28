<script setup lang="ts">
// What was said and changed, the newest at the end, next to where the next word is written. What was
// said stands in full, a change is one quiet line; older entries wait behind one press.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import MarkdownView from '../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useDirectory } from '../directory'
import type { Entry } from '../model'
import { useWords } from '../words'
import Who from './Who.vue'

const props = withDefaults(defineProps<{
  entries: readonly Entry[]
  /** How many of the newest stand open. */
  last?: number | undefined
  /** An entry that stands somewhere else on the page already. */
  except?: string | undefined
}>(), { last: 4 })
const { t } = useI18n()
const { nameOf } = useDirectory()
const words = useWords()
const all = ref(false)
const told = computed(() => props.entries.filter(({ id }) => id !== props.except))
const hidden = computed(() => (all.value || told.value.length <= props.last + 1 ? 0 : told.value.length - props.last))
const shown = computed(() => told.value.slice(hidden.value))
</script>

<template>
  <section v-if="told.length > 0" class="history">
    <h3>{{ t('projects.issue.history') }}</h3>
    <Button v-if="hidden > 0" size="sm" variant="ghost" class="earlier" @click="all = true">{{ t('projects.issue.earlier', { n: hidden }, hidden) }}</Button>
    <ol>
      <li v-for="entry in shown" :key="entry.id" :data-said="entry.text !== undefined || undefined">
        <template v-if="entry.text !== undefined">
          <Who :id="entry.by" aria-hidden="true" />
          <div class="said">
            <p class="line"><strong>{{ nameOf(entry.by) }}</strong> <time :datetime="entry.at" :title="words.exact(entry.at)">{{ words.moment(entry.at) }}</time></p>
            <MarkdownView :source="words.filled(entry.text)" />
          </div>
        </template>
        <p v-else-if="entry.change" class="line change"><span>{{ nameOf(entry.by) }} {{ words.change(entry.change) }} <time :datetime="entry.at" :title="words.exact(entry.at)">{{ words.moment(entry.at) }}</time></span></p>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.history { display: grid; gap: var(--ui-space-3); }
h3 { font-size: var(--ui-text-md); }
.earlier { justify-self: start; margin-inline-start: calc(1.75rem + var(--ui-space-3) - var(--ui-space-2)); }
ol { display: grid; gap: var(--ui-space-3); margin: 0; padding: 0; font-size: var(--ui-text-sm); list-style: none; }
li[data-said] { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; gap: var(--ui-space-3); }
.said { display: grid; gap: var(--ui-space-1); min-width: 0; }
.line { overflow-wrap: anywhere; }
.said > .line { align-content: center; min-height: 1.75rem; }
.change { display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); column-gap: var(--ui-space-3); color: var(--ui-ink-2); }
/* A dot in the column of the faces: something happened, nobody spoke. */
.change::before { content: ''; align-self: start; justify-self: center; width: 0.5em; height: 0.5em; margin-block-start: 0.5em; border-radius: var(--ui-radius-pill); background: var(--ui-border-strong); }
time { margin-inline-start: var(--ui-space-1); color: var(--ui-muted); white-space: nowrap; }
strong { font-weight: var(--ui-weight-semibold); }
</style>
