<script setup lang="ts">
// An answer that was wrong becomes a question of the agent's test: what was asked, and where the right answer stands.
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Combobox from '../../../../../ui/Combobox/Combobox.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useAct, type Refused } from '../act'
import type { Id } from '../model'
import { useResultWords } from '../tests/resultWords'

const props = defineProps<{ message: Id; question: string }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const id = useId()
const { act, busy } = useAct()
const { sections } = useResultWords(() => 'section')
const title = ref('')
const right = ref<string | number | null>(null)
const refused = ref<Refused | null>(null)
const at = (field: 'title' | 'right'): string | undefined => (refused.value?.at === field ? refused.value.text : undefined)
const elsewhere = computed(() => (refused.value !== null && refused.value.at !== 'title' && refused.value.at !== 'right' ? refused.value.text : undefined))
watch(open, (now) => { if (now) { title.value = props.question; right.value = null; refused.value = null } })
async function keep(): Promise<void> {
  refused.value = await act('keepQuestion', { message: props.message, title: title.value, right: right.value === null ? null : Number(right.value) })
  if (refused.value === null) open.value = false
}
</script>

<template>
  <Dialog v-model="open" size="sm" :title="t('agents.chat.keep.title')" :description="t('agents.chat.keep.text')" :busy="busy" :error="elsewhere">
    <form :id="id" novalidate @submit.prevent="keep">
      <Field :label="t('agents.chat.keep.question')" :error="at('title')"><Input v-model="title" name="title" autocomplete="off" /></Field>
      <Field :label="t('agents.chat.keep.right')" :error="at('right')"><Combobox v-model="right" name="right" :options="sections()" :placeholder="t('agents.chat.keep.choose')" /></Field>
    </form>
    <template #actions="{ close }">
      <Button @click="close">{{ t('agents.desk.act.cancel') }}</Button>
      <Button type="submit" :form="id" variant="primary" data-action="keepQuestion" :loading="busy">{{ t('agents.chat.keep.save') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
form { display: grid; gap: var(--ui-space-4); }
</style>
