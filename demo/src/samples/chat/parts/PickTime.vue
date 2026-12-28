<script setup lang="ts">
// A moment one picks by hand, when none of the usual times fits: something comes back then, a message goes
// out then.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import { useSubmit } from '../../../../../ui/submit'
import { dayAt } from '../time'
import type { Moment } from '../types'
import { useWords } from '../words'
import DayAndTime from './DayAndTime.vue'
import { useMoment } from './moment'

defineProps<{ title: string; /** The Button that takes it. */ go: string; action: string }>()
const emit = defineEmits<{ choose: [at: Moment] }>()
const { t } = useI18n()
const words = useWords()

const picking = ref(false)
const { day, time, set, take } = useMoment()
const { form, errors, clear } = useSubmit(async () => {
  const at = take()
  picking.value = false
  emit('choose', at)
})
defineExpose({
  open(): void {
    clear()
    set(dayAt(words.now(), 1, '08:00'))
    picking.value = true
  },
})
</script>

<template>
  <Dialog v-model="picking" :title="title" :form="form" :dirty="false" size="sm">
    <DayAndTime v-model:day="day" v-model:time="time" :errors="errors" />
    <template #actions>
      <Button @click="picking = false">{{ t('ui.cancel') }}</Button>
      <Button type="submit" variant="primary" :data-action="action">{{ go }}</Button>
    </template>
  </Dialog>
</template>
