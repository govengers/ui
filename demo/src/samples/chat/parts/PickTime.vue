<script setup lang="ts">
// A moment one picks by hand, when none of the usual times fits: something comes back then, a message goes
// out then.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import { dayAt } from '../time'
import type { Moment } from '../types'
import { useWords } from '../words'

defineProps<{ title: string; /** The Button that takes it. */ go: string; action: string }>()
const emit = defineEmits<{ choose: [at: Moment] }>()
const { t } = useI18n()
const words = useWords()

const picking = ref(false)
/** As the field writes it: "2027-01-20T08:00". */
const time = ref('')
const earliest = ref('')
defineExpose({
  open(): void {
    const now = words.now()
    earliest.value = now.slice(0, 16)
    time.value = dayAt(now, 1, '08:00').slice(0, 16)
    picking.value = true
  },
})
const { form, errors } = useSubmit(async () => {
  picking.value = false
  emit('choose', `${time.value}:00.000`)
})
</script>

<template>
  <Dialog v-model="picking" :title="title" :form="form" :dirty="false" size="sm">
    <Field :label="t('chat.item.pickLabel')" :error="errors['until']" required><Input v-model="time" type="datetime-local" name="until" :min="earliest" /></Field>
    <template #actions>
      <Button @click="picking = false">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" :data-action="action">{{ go }}</Button>
    </template>
  </Dialog>
</template>
