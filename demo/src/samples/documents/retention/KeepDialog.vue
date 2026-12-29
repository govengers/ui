<script setup lang="ts">
// Hold, keep longer, release: the three ask why, because somebody will want to know in a few years.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useNow } from '../../../../../ui/now'
import { useSubmit } from '../../../../../ui/submit'
import { dayOf, yearOf } from '../model/time'
import { stopped, useWords } from '../words'
import type { ShownDocument } from '../world'
import { useKeeping, type Act } from './useKeeping'

const props = defineProps<{ act: Act; documents: readonly ShownDocument[] }>()
const emit = defineEmits<{ done: [] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const words = useWords()
const now = useNow('minute')
const keep = useKeeping()

const one = computed(() => (props.documents.length === 1 ? props.documents[0] : undefined))
const title = computed(() => t(`documents.retention.keep.${props.act}${one.value ? '' : 'Many'}`, { title: one.value?.title, n: props.documents.length }))
const description = computed(() => {
  if (props.act === 'longer') return undefined
  if (props.act === 'hold') return t(`documents.retention.keep.holdText${one.value ? '' : 'Many'}`)
  const { hold, due, keepUntil } = one.value!
  return stopped(t(`documents.retention.keep.${due ? 'releaseText' : keepUntil === null ? 'releaseOpen' : 'releaseKept'}`, { reason: hold!.reason, day: keepUntil === null ? '' : words.value.day(keepUntil) }))
})
/** A period ends with a year, so what is kept longer comes up again with the others in a January. */
const thisYear = computed(() => yearOf(dayOf(now.value.getTime())))
const years = computed(() => Array.from({ length: 10 }, (_, index) => ({ value: thisYear.value + index, label: t('documents.retention.keep.endOf', { year: thisYear.value + index }) })))
const year = ref<string | number | null>(null)
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (!await keep(props.act, props.documents, { reason: reason.value.trim(), until: `${year.value}-12-31` })) return
  open.value = false
  emit('done')
})
watch(open, (is) => {
  if (!is) return
  year.value = thisYear.value
  reason.value = ''
  clear()
}, { immediate: true })
const verb = computed(() => t(`documents.retention.${{ hold: 'placeHold', longer: 'keepLonger', release: 'release' }[props.act]}`))
</script>

<template>
  <Dialog v-model="open" :title="title" :description="description" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <Field v-if="act === 'longer'" :label="t('documents.retention.keep.until')" :error="errors['until']" required><Select v-model="year" name="until" :options="years" /></Field>
      <Field :label="t('documents.retention.keep.reason')" :hint="t(`documents.retention.keep.hint.${act}`)" :error="errors['reason']" required><Textarea v-model="reason" name="reason" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.retention.keep.cancel') }}</Button>
      <Button type="submit" variant="primary" :data-action="{ hold: 'placeHold', longer: 'extendRetention', release: 'releaseHold' }[act]" :loading="busy">{{ verb }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
