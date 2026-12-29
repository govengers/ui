<script setup lang="ts">
// What a tool gave back, line by line: the beginning of it, or the end where that is the news. All of it is one press away.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { OutputLine } from '../data/outputs'

const props = defineProps<{ lines: readonly OutputLine[]; label: string; /** What is new stands last. */ tail?: boolean }>()
const { t } = useI18n()
const some = 12
const all = ref(false)
const cut = computed(() => !all.value && props.lines.length > some + 2)
const shown = computed(() => (!cut.value ? props.lines : props.tail ? props.lines.slice(-some) : props.lines.slice(0, some)))
</script>

<template>
  <div class="output">
    <Button v-if="cut && tail" size="sm" variant="ghost" @click="all = true">{{ t('agents.run.showAll', { n: lines.length }) }}</Button>
    <ol :aria-label="label" tabindex="0"><li v-for="(line, index) in shown" :key="index" :data-result="line.result"><Icon v-if="line.result" :name="line.result === 'failed' ? 'x' : 'check'" size="sm" :label="t(`agents.run.${line.result}`)" />{{ line.text }}</li></ol>
    <Button v-if="cut && !tail" size="sm" variant="ghost" @click="all = true">{{ t('agents.run.showAll', { n: lines.length }) }}</Button>
  </div>
</template>

<style scoped>
.output { display: grid; justify-items: start; gap: var(--ui-space-1); min-inline-size: 0; }
/* Its columns stand under each other, so a line does not break: what is longer scrolls. The name of a test has none and goes on below. */
ol { justify-self: stretch; margin: 0; padding: 0; list-style: none; overflow-x: auto; font-family: var(--ui-font-mono); font-size: var(--ui-text-xs); line-height: var(--ui-leading); white-space: pre; color: var(--ui-ink-2); outline-offset: 2px; }
[data-result] { display: flex; gap: var(--ui-space-2); white-space: normal; overflow-wrap: anywhere; }
li > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-success-ink); }
[data-result="failed"], [data-result="failed"] > .ui-icon { color: var(--ui-danger); }
.output > .ui-button { margin-inline-start: calc(-1 * var(--ui-control-px)); }
</style>
