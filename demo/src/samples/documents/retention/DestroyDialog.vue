<script setup lang="ts">
// The one act without a way back: it says how many of which kind, what of it is on paper as well, and
// has the number typed. The focus begins in that field, never on the red Button.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { useCommand } from '../useCommand'
import { calls, type ShownDocument } from '../world'

const props = defineProps<{ documents: readonly ShownDocument[] }>()
const emit = defineEmits<{ started: [] }>()
const open = defineModel<boolean>({ required: true })
const { t, locale } = useI18n()
const commands = useCommand()

const number = computed(() => props.documents.length)
const list = (parts: string[]): string => new Intl.ListFormat(locale.value).format(parts)
/** "1 set of annual accounts, 16 letters, and 36 vouchers" */
const kinds = computed(() => list([...new Set(props.documents.map(({ retention }) => retention!))].map((kind) => {
  const n = props.documents.filter(({ retention }) => retention === kind).length
  return t(`documents.retention.many.${kind}`, { n }, n)
})))
const paper = computed(() => list(props.documents.flatMap(({ title, paperCopy: place }) => (place === null ? [] : [t('documents.retention.ask.copy', { title, place })]))))
const typed = ref('')
const { form, busy, error, clear } = useSubmit(async () => {
  await commands.runForGood(calls.destroyDocuments, {}, { documents: props.documents.map(({ id }) => id) })
  open.value = false
  emit('started')
})
watch(open, (is) => {
  if (!is) return
  typed.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" variant="danger" :title="t('documents.retention.ask.title', { n: number }, number)" :description="t('documents.retention.ask.text')" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <p>{{ t('documents.retention.ask.kinds', { list: kinds }) }}</p>
      <p v-if="paper">{{ t('documents.retention.ask.paper', { list: paper }) }}</p>
      <Field :label="t('documents.retention.ask.confirm', { n: number })" required>
        <Input v-model="typed" name="confirm" inputmode="numeric" autocomplete="off" :pattern="String(number)" :title="t('documents.retention.ask.wrong', { n: number })" />
      </Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.retention.ask.cancel') }}</Button>
      <Button type="submit" variant="danger" data-action="destroyDocuments" :loading="busy">{{ t('documents.retention.destroy', { n: number }) }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
.fields p { margin: 0; }
</style>
