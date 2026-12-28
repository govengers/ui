<script setup lang="ts">
// Somebody else decides in this person's place, and reads why.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { me, people, personOf } from '../model/people'
import type { DeskItem } from '../world'
import type { Decisions } from './useDecisions'

const props = defineProps<{ item: DeskItem; handOver: Decisions['handOver'] }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()

/** Not somebody who decides on it anyway. */
const others = computed(() => people.filter(({ id }) => id !== me && !props.item.route!.steps.some((step) => step.people.some((person) => person.id === id))).map(({ id, name, role }) => ({ value: id, label: `${name}, ${role}` })))
const to = ref<string | null>(null)
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (await props.handOver(props.item, personOf(to.value!), reason.value.trim())) open.value = false
})
watch(open, (now) => {
  if (!now) return
  to.value = null
  reason.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.desk.handOverTitle', { title: item.document.title })" :description="t('documents.desk.handOverText')" :busy="busy">
    <form id="desk-hand-over" class="form" v-bind="form">
      <Banner v-if="error" variant="danger">{{ error }}</Banner>
      <Field :label="t('documents.desk.to')" :error="errors['to']" required><Select v-model="to" name="to" :options="others" :placeholder="t('documents.desk.choosePerson')" /></Field>
      <Field :label="t('documents.desk.reason')" :hint="t('documents.desk.reasonHint')" :error="errors['reason']" required><Textarea v-model="reason" name="reason" /></Field>
    </form>
    <template #actions>
      <Button :disabled="busy" @click="open = false">{{ t('documents.desk.cancel') }}</Button>
      <Button type="submit" form="desk-hand-over" variant="primary" data-action="handOverStep" :loading="busy">{{ t('documents.desk.handOver') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.form { display: grid; gap: var(--ui-space-4); padding-block-end: var(--ui-space-1); }
</style>
