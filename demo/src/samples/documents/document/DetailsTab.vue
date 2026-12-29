<script setup lang="ts">
// What is known of a document, in two lists: what was read from its page, each value tied to its place
// there, and what the archive adds. A value is changed where it stands.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import { useLive } from '@/api/vue'
import type { MarkLink } from '../../../../../ui/blocks/PageViewer/pages'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import MoneyInput from '../../../../../ui/MoneyInput/MoneyInput.vue'
import Skeleton from '../../../../../ui/Skeleton/Skeleton.vue'
import { errorText } from '../../../../../ui/submit'
import ValuePicker from '../../../../../ui/ValuePicker/ValuePicker.vue'
import { useRouteActs } from '../approvals/useRouteActs'
import { fieldKind } from '../model/fields'
import { me } from '../model/people'
import { live, type DocumentData } from '../world'
import { useDetails } from './details'
import type { FactsOf } from './useDocument'

const props = defineProps<{ data: DocumentData; /** The number of the version on the screen. */ version: number; facts: FactsOf; link: MarkLink }>()
const emit = defineEmits<{ shown: [] }>()
const { t } = useI18n()
const { read, archive, save, tag } = useDetails(() => props.data, () => props.facts)
const { withdraw } = useRouteActs()

const older = computed(() => props.version !== props.data.document.version)
/** Of which version the values are, where that is not plain. */
const said = computed(() => {
  const { facts, version: n } = props
  if (facts.state === 'unknown') return t('documents.document.unknown', { n })
  if (facts.state === 'now' && facts.from !== undefined) return t('documents.document.notRead', { n, from: facts.from })
  return older.value && facts.state !== 'failed' ? t('documents.document.then', { n }) : undefined
})
const running = computed(() => props.data.routes.find(({ state }) => state === 'open'))
const fixed = computed(() => older.value || running.value !== undefined || props.data.document.trashedAt !== null)

const tags = useLive(live.tags)
const tagOptions = computed(() => [...new Set([...tags.data.value ?? [], ...props.data.document.tags])].map((name) => ({ value: name, label: name })))
/** Its own press opens a list; pointing at it shows the place. */
const picked = ({ edit }: Description): boolean => typeof edit === 'object' && edit.options !== undefined
function show(anchor: string): void {
  props.link.show(anchor)
  emit('shown')
}
</script>

<template>
  <div class="details">
    <section v-if="read.length > 0">
      <h3>{{ t('documents.document.read') }}</h3>
      <p v-if="said" class="fixed">{{ said }}</p>
      <Skeleton v-if="facts.state === 'waiting'" :lines="4" />
      <Banner v-else-if="facts.state === 'failed'" variant="danger">{{ t('documents.document.factsFailed', { n: version }) }} {{ errorText(facts.error, t) }}<template #action><Button size="sm" @click="facts.retry">{{ t('ui.retry') }}</Button></template></Banner>
      <DescriptionList v-else-if="facts.state !== 'unknown'" :items="read" beside :columns="1" :save="fixed ? undefined : save">
        <template v-for="fact in read" :key="fact.key" #[`value-${fact.key}`]>
          <span class="value">
            <RouterLink v-if="fact.to" :to="fact.to">{{ fact.value }}</RouterLink>
            <button v-else-if="fact.anchor && (fixed || !picked(fact))" type="button" class="place" v-bind="link.of(fact.anchor)" @click="show(fact.anchor)">{{ fact.value }}<span class="ui-visually-hidden">. {{ t('documents.parts.showOnPage', { field: fact.label }) }}</span></button>
            <span v-else v-bind="fact.anchor ? link.of(fact.anchor) : {}">{{ fact.value }}</span>
            <span v-if="fact.unsure" class="unsure">{{ t('documents.document.unsure') }}</span>
          </span>
        </template>
        <template v-for="fact in read.filter(({ key }) => fieldKind(key) === 'money')" :key="fact.key" #[`edit-${fact.key}`]="{ value, update, busy }">
          <MoneyInput size="sm" :readonly="busy" align="start" :name="fact.key" :model-value="value === '' ? null : Number(value)" @update:model-value="(cents) => update(cents === null ? '' : String(cents))" />
        </template>
        <template v-for="fact in read.filter(({ key }) => fieldKind(key) === 'day')" :key="fact.key" #[`edit-${fact.key}`]="{ value, update, busy }">
          <DateField size="sm" :readonly="busy" :name="fact.key" :model-value="value || null" @update:model-value="(day) => update(day ?? '')" />
        </template>
      </DescriptionList>
    </section>
    <section>
      <h3>{{ t('documents.document.archive') }}</h3>
      <DescriptionList :items="archive" beside :columns="1" :save="fixed ? undefined : save">
        <template #value-tags>
          <ValuePicker v-if="!fixed" :model-value="data.document.tags" name="tags" :label="t('documents.document.tags')" :options="tagOptions" :placeholder="t('documents.document.noTags')" :create="(name) => ({ value: name.trim(), label: name.trim() })" @update:model-value="(chosen) => tag((chosen as string[]).map(String))" />
          <span v-else>{{ data.document.tags.join(', ') || t('documents.document.noTags') }}</span>
        </template>
        <template #edit-date="{ value, update, busy }"><DateField size="sm" :readonly="busy" name="date" :model-value="value || null" @update:model-value="(day) => update(day ?? '')" /></template>
      </DescriptionList>
    </section>
    <p v-if="running" class="fixed">{{ t('documents.document.locked') }} <Button v-if="running.askedBy === me" size="sm" data-action="withdrawApproval" @click="withdraw(running)">{{ t('documents.document.withdrawFirst') }}</Button></p>
  </div>
</template>

<style scoped>
.details { display: grid; gap: var(--ui-space-5); }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-md); }
.fixed { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-2); margin: 0; color: var(--ui-ink-2); font-size: var(--ui-text-sm); text-wrap: pretty; }
h3 + .fixed { margin-block-end: var(--ui-space-2); }
.value { display: grid; justify-items: start; min-inline-size: 0; }
.place { max-inline-size: 100%; padding: 0; border: 0; border-radius: var(--ui-radius-sm); background: none; color: inherit; font: inherit; text-align: start; overflow-wrap: anywhere; cursor: pointer; }
@media (hover: hover) { .place:hover { color: var(--ui-accent); } }
.place[data-lit] { color: var(--ui-accent); }
/* A finger gets more than the words, and rows that keep apart. */
@media (pointer: coarse) {
  .details :deep(.ui-description-list) { row-gap: var(--ui-space-3); }
  .place { position: relative; }
  .place::after { content: ''; position: absolute; inset: -.75rem -.5rem; }
}
/* It can be changed, said as the other values say it. */
@media (hover: hover) { .details :deep(.ui-description__value .ui-value-picker__words) { text-decoration: underline dotted 1px var(--ui-border-strong); text-underline-offset: 0.3em; } }
.unsure { color: var(--ui-warning); font-size: var(--ui-text-xs); }
</style>
