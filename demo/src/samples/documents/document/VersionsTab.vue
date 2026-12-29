<script setup lang="ts">
// All versions, the newest first. The chosen one is on the page, and below the list stands what it
// changed against the one before. An older one can become the current one again: as a copy on top.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { formatBytes } from '../../../../../ui/format'
import ItemList, { type ListItem } from '../../../../../ui/ItemList/ItemList.vue'
import { useSubmit } from '../../../../../ui/submit'
import { hasPage } from '../papers'
import ChangeList from '../parts/ChangeList.vue'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type DocumentData, type ShownVersion } from '../world'

const props = defineProps<{ data: DocumentData; version: ShownVersion }>()
const emit = defineEmits<{ show: [version: number]; shown: []; add: [] }>()
const { t, locale } = useI18n()
const words = useWords()
const { run } = useCommand()

const current = computed(() => props.data.document.version)
const items = computed(() => props.data.versions.map(({ number, at, note, copyOf }): ListItem => ({
  id: String(number), title: t('documents.words.version', { n: number }), end: words.value.soon(at.slice(0, 10)),
  text: copyOf === undefined ? note || (number === props.data.versions.at(-1)!.number ? t(`documents.document.versions.${number === 1 ? 'first' : 'oldest'}`) : '') : t('documents.document.versions.copy', { n: copyOf }),
})))
const older = computed(() => props.version.number !== current.value)
const fixed = computed(() => props.data.document.state === 'inApproval' || props.data.document.trashedAt !== null)
const facts = computed(() => [props.version.byName, ...(hasPage(props.version) ? [t('documents.document.versions.pages', { n: props.version.pages }, props.version.pages)] : []), formatBytes(props.version.size, locale.value)].join(', '))

/** Pressed twice it makes one copy, and its number is what the server gave it. */
const restoring = useSubmit(async () => {
  const { number } = props.version
  const { id, title } = props.data.document
  let made: number | undefined
  await run({
    text: (answer) => t('documents.document.versions.madeCurrent', { n: number, title, next: answer?.['number'] ?? current.value + 1 }), call: calls.restoreVersion, params: { id }, body: { number }, onFailure: 'throw',
    answered: (answer) => { made = Number(answer['number']) },
  })
  if (made !== undefined) emit('show', made)
})
</script>

<template>
  <div class="versions">
    <ItemList :model-value="String(version.number)" :items="items" :label="t('documents.document.versions.list', { title: data.document.title })" @update:model-value="(id) => id && emit('show', Number(id))" @open="emit('shown')">
      <!-- Only where it is not the current one: that is the one everybody expects. -->
      <template #title="{ item }">{{ item.title }} <Badge v-if="item.id === String(data.document.inForce)" class="counts" variant="success">{{ t('documents.document.versions.inForce') }}</Badge></template>
      <template #text="{ item }"><span class="said">{{ item.text }}</span></template>
    </ItemList>
    <section class="one">
      <!-- Its name again: the list ends with another version. -->
      <div><h3>{{ t('documents.document.versions.whole', { n: version.number }) }}</h3><p class="facts">{{ facts }}</p></div>
      <ChangeList v-if="version.changes" :document="data.document.id" :changes="version.changes" @shown="emit('shown')" />
      <p v-else-if="version.paper === null && data.versions.length > 1" class="facts">{{ t('documents.document.versions.noText') }}</p>
      <div v-if="older && !fixed" class="restore">
        <p>{{ t('documents.document.versions.makeCurrentHint', { n: version.number, next: current + 1 }) }}</p>
        <Banner v-if="restoring.error.value" variant="danger">{{ restoring.error.value }}</Banner>
        <Button data-action="restoreVersion" :loading="restoring.busy.value" @click="restoring.submit">{{ t('documents.document.versions.makeCurrent') }}</Button>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* The rows go from edge to edge of the pane, their words stand under those of the tabs. */
.versions { --ui-list-p: var(--_edge, var(--ui-space-5)); display: grid; gap: var(--ui-space-4); }
.versions > :first-child { margin: calc(-1 * var(--_top, 0px)) calc(-1 * var(--_edge, var(--ui-space-5))) 0; }
.counts { margin-inline-start: var(--ui-space-1); }
.said { display: block; white-space: normal; text-wrap: pretty; }
.one { display: grid; gap: var(--ui-space-3); }
h3 { margin: 0; font-size: var(--ui-text-md); }
.facts, .restore p { margin: 0; color: var(--ui-ink-2); }
.restore { display: grid; justify-items: start; gap: var(--ui-space-2); padding-block-start: var(--ui-space-3); border-block-start: 1px solid var(--ui-divider); text-wrap: pretty; }
</style>
