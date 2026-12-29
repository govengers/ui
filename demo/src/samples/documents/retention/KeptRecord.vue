<script setup lang="ts">
// One document beside the list, to decide about it: why its time is over or why it stays, then its page as
// large as there is room, then the rest of what is known.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { folderPlace } from '../library/address'
import { dayOf } from '../model/time'
import { personOf } from '../model/people'
import { classOf } from '../rules/retention'
import PageButton from '../parts/PageButton.vue'
import { useWords } from '../words'
import type { ShownDocument } from '../world'

const props = defineProps<{ document: ShownDocument }>()
defineEmits<{ read: [] }>()
const { t } = useI18n()
const words = useWords()

/** "Letters, 6 years": the rule; or why somebody wanted it longer. */
const rule = computed(() => {
  const { type, retention, keepLonger } = props.document
  if (keepLonger !== null) return keepLonger.reason
  const years = classOf(type)?.years
  return years == null ? '' : `${t(`documents.retention.class.${retention}`)}, ${t('documents.retention.years', { n: years }, years)}`
})
const fact = (key: string, value: string | null, more: Partial<Description> = {}): Description[] => (value ? [{ key, label: t(`documents.retention.fact.${key}`), value, ...more }] : [])
const why = computed((): Description[] => {
  const { hold, keepUntil } = props.document
  return [
    ...fact('reason', hold && hold.reason), ...fact('by', hold && `${words.value.person(personOf(hold.by))}, ${words.value.day(dayOf(hold.at))}`),
    ...fact('until', keepUntil && words.value.day(keepUntil)), ...fact('rule', rule.value),
  ]
})
const facts = computed((): Description[] => {
  const { id, folder, from, date, amount, path, paperCopy } = props.document
  return [
    ...fact('from', from), ...fact('date', date && words.value.day(date)), ...fact('amount', amount === null ? null : words.value.money(amount)), ...fact('place', path, { to: folderPlace(folder, {}, id) }), ...fact('paper', paperCopy),
  ]
})
</script>

<template>
  <div class="kept">
    <DescriptionList :items="why" :columns="1" beside />
    <PageButton class="page" :page="document" :label="t('documents.retention.read')" @click="$emit('read')" />
    <DescriptionList :items="facts" :columns="1" beside />
  </div>
</template>

<style scoped>
.kept { display: grid; gap: var(--ui-space-4); }
/* On a phone the page leaves room for what is said about it. */
@media (max-width: 40rem) { .page { max-inline-size: 32dvh; } }
</style>
