<script setup lang="ts">
// The destruction and its record. While it runs the record is written beside it, a line for each document
// that is gone; then its first page stays, large as long as nothing is left to decide, because it is what remains.
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Button from '../../../../../ui/Button/Button.vue'
import ProgressBar from '../../../../../ui/ProgressBar/ProgressBar.vue'
import { formatNumber } from '../../../../../ui/format'
import { goOnAt } from '../../../../../ui/focus'
import { useSubmit } from '../../../../../ui/submit'
import { documentAt } from '../document/address'
import { whyNot } from '../library/facts'
import PageThumb from '../parts/PageThumb.vue'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type DestructionData } from '../world'

const props = defineProps<{ data: DestructionData; /** When there is something to decide again; nothing while there still is. */ next?: string | undefined }>()
const { t, locale } = useI18n()
const words = useWords()
const list = (parts: string[]): string => new Intl.ListFormat(locale.value).format(parts)
const number = (n: number): string => formatNumber(n, locale.value)

const commands = useCommand()
/** What is gone by then stays gone; it gets its record like the others. */
const { submit: stop, busy: stopping, error } = useSubmit(() => commands.runForGood(calls.stopDestruction, { id: props.data.running!.id }, undefined))
const running = computed(() => props.data.running)
const last = computed(() => props.data.last)
const headline = computed(() => {
  if (running.value) return t('documents.retention.running', { n: number(running.value.documents.length) }, running.value.documents.length)
  const { status, gone, left } = last.value!
  return gone === 0 ? t(`documents.retention.after.${status === 'stopped' ? 'none' : 'nothing'}`) : status === 'stopped' ? t('documents.retention.after.stopped', { n: number(gone), left: number(left) }) : t('documents.retention.after.done', { n: number(gone) }, gone)
})
/** It came to its end before one's eyes: the focus is with the sentence that says so. */
const heading = useTemplateRef('heading')
watch(() => running.value?.id, async (now, before) => {
  if (now !== undefined || before === undefined) return
  await nextTick()
  goOnAt(heading.value)
  heading.value?.scrollIntoView({ block: 'nearest' })
})
</script>

<template>
  <section class="destruction" :class="running ? 'running' : 'after'" :data-large="running !== null || next !== undefined || undefined">
    <div class="row">
      <div class="words">
        <h2 ref="heading">{{ headline }}</h2>
        <template v-if="running">
          <ProgressBar class="bar" size="md" :label="headline" :value="running.done / running.documents.length" />
          <p class="at">{{ t('documents.retention.at', { done: number(running.done), n: number(running.documents.length) }) }}</p>
          <Button data-action="stopDestruction" :loading="stopping" @click="stop">{{ t('documents.retention.stop') }}</Button>
          <p v-if="error" role="alert">{{ error }}</p>
        </template>
        <template v-else>
          <!-- The files are gone, the paper is not: that is what is left to do. -->
          <p v-if="last!.shred.length > 0" class="shred">{{ t('documents.retention.after.shred', { list: list(last!.shred.map((one) => t('documents.retention.ask.copy', one))) }) }}</p>
          <template v-if="last!.still.length > 0">
            <p>{{ t('documents.retention.after.stayed', { n: number(last!.still.length) }, last!.still.length) }}</p>
            <ul class="still"><li v-for="document in last!.still" :key="document.id"><RouterLink :to="documentAt(document.id)">{{ document.title }}</RouterLink> <span>{{ whyNot(document, words, t) }}</span></li></ul>
          </template>
          <template v-if="last!.paper">
            <p>{{ t('documents.retention.after.text', { title: last!.paper.title, day: words.day(last!.paper.keepUntil!) }) }}</p>
            <Button :to="documentAt(last!.paper.id)">{{ t('documents.retention.after.open') }}</Button>
          </template>
          <p v-if="next" class="next">{{ next }}</p>
        </template>
      </div>
      <PageThumb v-if="running?.paper" class="page" :document="{ paper: running.paper, file: null, state: 'filed' }" :page="running.page" />
      <!-- The same way as the Button, for whoever presses the page. -->
      <RouterLink v-else-if="last?.paper && !running" :to="documentAt(last.paper.id)" tabindex="-1" aria-hidden="true" class="page"><PageThumb :document="last.paper" /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
.destruction { container-type: inline-size; }
.row { display: grid; gap: var(--ui-space-6); }
.words { display: grid; align-content: start; justify-items: start; gap: var(--ui-space-3); max-inline-size: 34rem; }
.words p { margin: 0; color: var(--ui-ink-2); }
h2 { margin: 0; border-radius: var(--ui-radius-sm); font-family: var(--ui-font-headline); font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); line-height: var(--ui-leading-tight); }
.destruction[data-large] h2 { font-size: var(--ui-text-xl); }
.bar { inline-size: 100%; }
.at { font-variant-numeric: tabular-nums; }
.words .shred { color: var(--ui-ink); font-weight: var(--ui-weight-medium); }
.still { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.still span { color: var(--ui-ink-2); }
.words .next { margin-block-start: var(--ui-space-3); }
.page { box-shadow: 0 0 0 1px var(--ui-paper-line), var(--ui-shadow-md); }
.page:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 0.1875rem; }
.destruction[data-large] .page { inline-size: 100%; max-inline-size: 36rem; }
/* With the rest of the list under it the page is as large as it takes to know it. */
.destruction:not([data-large]) .row:has(.page) { grid-template-columns: clamp(6rem, 22cqi, 11rem) minmax(0, 1fr); align-items: center; }
.destruction:not([data-large]) .page { order: -1; }
@container (min-width: 44rem) { .destruction[data-large] .row { grid-template-columns: minmax(16rem, 24rem) minmax(0, 36rem); gap: var(--ui-space-8); } }
</style>
