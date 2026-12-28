<script setup lang="ts">
// A link lives longer: the same address, another last day.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import { useNow } from '../../../../../ui/now'
import { useSubmit } from '../../../../../ui/submit'
import { dayOf, plusDays } from '../model/time'
import type { ShownShare } from '../world'
import { useShareActs } from './useShareActs'

const props = defineProps<{ share: ShownShare }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { extend } = useShareActs()
const now = useNow('minute')
const today = computed(() => dayOf(now.value.getTime()))
const choices = computed(() => [7, 30, 90].map((n) => ({ label: t('documents.sharing.dialog.inDays', { n }), day: plusDays(today.value, n) })))
const ends = ref<string | null>(null)
const { form, busy, error, errors, clear } = useSubmit(async () => { if (await extend(props.share, ends.value!)) open.value = false })
watch(open, (is) => {
  if (!is) return
  ends.value = plusDays(today.value, 30)
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('documents.sharing.extend.title', { who: share.forWhom })" :form="form" :busy="busy" :error="error">
    <Field :label="t('documents.sharing.extend.until')" :error="errors['ends']" required><DateField v-model="ends" name="ends" :min="today" :choices="choices" /></Field>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.sharing.dialog.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="extendShareLink" :loading="busy">{{ t('documents.sharing.extend.save') }}</Button>
    </template>
  </Dialog>
</template>
