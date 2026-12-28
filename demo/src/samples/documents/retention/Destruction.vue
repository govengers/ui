<script setup lang="ts">
// The destruction while it runs, and what remains of it: the record, whose page comes up once when it is
// written. After that it is a page beside a sentence, as long as there is nothing newer.
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import ProgressBar from '../../../../../ui/ProgressBar/ProgressBar.vue'
import { formatNumber } from '../../../../../ui/format'
import { useSubmit } from '../../../../../ui/submit'
import PageThumb from '../parts/PageThumb.vue'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type DestructionData, type ShownDocument } from '../world'

const props = defineProps<{ data: DestructionData }>()
defineEmits<{ read: [record: ShownDocument] }>()
const { t, locale } = useI18n()
const words = useWords()
const number = (n: number): string => formatNumber(n, locale.value)

const commands = useCommand()
/** What is gone by then stays gone; it gets its record like the others. */
const { submit: stop, busy: stopping, error } = useSubmit(() => commands.runForGood(calls.stopDestruction, { id: props.data.running!.id }, undefined))
const title = computed(() => t('documents.retention.running', { n: number(props.data.running!.documents.length) }, props.data.running!.documents.length))
const last = computed(() => props.data.last)
const headline = computed(() => {
  const { status, done, left } = last.value!
  return done === 0 ? t('documents.retention.after.none') : status === 'stopped' ? t('documents.retention.after.stopped', { n: number(done), left: number(left) }) : t('documents.retention.after.done', { n: number(done) }, done)
})
/** It came to its end before one's eyes: the page rises, and the focus is with the sentence. */
const risen = ref(false)
const heading = useTemplateRef('heading')
watch(() => props.data.running?.id, async (now, before) => {
  risen.value = now === undefined && before !== undefined
  if (!risen.value) return
  await nextTick()
  heading.value?.focus({ preventScroll: true })
})
</script>

<template>
  <section v-if="data.running" class="running">
    <h2>{{ title }}</h2>
    <Button data-action="stopDestruction" :loading="stopping" @click="stop">{{ t('documents.retention.stop') }}</Button>
    <ProgressBar class="bar" size="md" :label="title" :value="data.running.done / data.running.documents.length" />
    <p class="at">{{ t('documents.retention.at', { done: number(data.running.done), n: number(data.running.documents.length) }) }}</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </section>
  <section v-else-if="last" class="after" :data-risen="risen || undefined">
    <div v-if="last.paper" class="frame"><PageThumb class="page" :document="last.paper" /></div>
    <div class="words">
      <h2 ref="heading" tabindex="-1">{{ headline }}</h2>
      <template v-if="last.paper">
        <p>{{ t('documents.retention.after.text', { title: last.paper.title, day: words.day(last.paper.keepUntil!) }) }}</p>
        <Button @click="$emit('read', last.paper)">{{ t('documents.retention.after.open') }}</Button>
      </template>
    </div>
  </section>
</template>

<style scoped>
h2 { margin: 0; outline: none; font-family: var(--ui-font-headline); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
.running { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--ui-space-3) var(--ui-space-4); max-inline-size: 44rem; }
.bar, .running p { grid-column: 1 / -1; }
.running p { margin: 0; }
.at { font-variant-numeric: tabular-nums; }
.after { display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: var(--ui-space-6); }
.after:not(:has(.frame)) { grid-template-columns: minmax(0, 1fr); }
.frame { inline-size: clamp(6rem, 22vw, 11rem); padding: var(--ui-space-1); overflow: hidden; }
.page { box-shadow: 0 0 0 1px var(--ui-paper-line), var(--ui-shadow-md); }
.words { display: grid; justify-items: start; gap: var(--ui-space-3); max-inline-size: 34rem; }
.words p { margin: 0; color: var(--ui-ink-2); }
.after[data-risen] .page { animation: rise var(--ui-duration-slow) var(--ui-ease-out) backwards; }
.after[data-risen] .words { animation: come var(--ui-duration) var(--ui-ease-out) backwards; }
@keyframes rise { from { translate: 0 calc(60% * var(--ui-motion)); opacity: 0; } }
@keyframes come { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .after[data-risen] .page, .after[data-risen] .words { animation: none; } }
</style>
