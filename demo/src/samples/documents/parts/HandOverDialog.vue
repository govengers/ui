<script setup lang="ts">
// A step of a route goes to somebody else, who reads why: the own one, or that of a colleague who has
// had it too long. Whoever decides on the document anyway cannot take it.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Select from '../../../../../ui/Select/Select.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { useSubmit } from '../../../../../ui/submit'
import { me, people, personOf } from '../model/people'
import type { Person } from '../model/types'
import type { ShownRoute } from '../world'

const props = defineProps<{
  route: ShownRoute
  /** Whose step it is. */
  from: Person
  /** False when it was refused and said so elsewhere; throws for the dialog to say it. */
  handOver: (to: Person, reason: string) => Promise<boolean>
}>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()

const others = computed(() => people.filter(({ id }) => !props.route.steps.some((step) => step.people.some((person) => person.id === id))).map(({ id, name, role }) => ({ value: id, label: `${name}, ${role}` })))
const to = ref<string | null>(null)
const reason = ref('')
const { form, busy, error, errors, clear } = useSubmit(async () => {
  if (await props.handOver(personOf(to.value!), reason.value.trim())) open.value = false
})
watch(open, (now) => {
  if (!now) return
  to.value = null
  reason.value = ''
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t('documents.approvals.handOverTitle', { title: route.title })" :description="from.id === me ? t('documents.approvals.handOverMine') : t('documents.approvals.handOverText', { person: from.name })" :form="form" :busy="busy" :error="error">
    <div class="fields">
      <Field :label="t('documents.approvals.to')" :error="errors['to']" required><Select v-model="to" name="to" :options="others" :placeholder="t('documents.approvals.choosePerson')" /></Field>
      <Field :label="t('documents.approvals.reason')" :hint="t('documents.approvals.reasonHint')" :error="errors['reason']" required><Textarea v-model="reason" name="reason" /></Field>
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.approvals.cancel') }}</Button>
      <Button type="submit" variant="primary" data-action="handOverStep" :loading="busy">{{ t('documents.approvals.handOver') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
