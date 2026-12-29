<script setup lang="ts">
// A moment as two fields: a day and a time, each typed the way the people here write it, 20.01.2027 in either
// language. Nothing before today.
import { useI18n } from 'vue-i18n'
import DateField from '../../../../../ui/DateField/DateField.vue'
import Field from '../../../../../ui/Field/Field.vue'
import TimeField from '../../../../../ui/TimeField/TimeField.vue'
import { dayOf } from '../time'
import { useWords } from '../words'

defineProps<{ /** What the day is, when it is not only a day: "Answer until". */ label?: string; /** What is wrong, by the name of the field. */ errors: Record<string, string | undefined> }>()
/** "2027-01-20" and "08:00". */
const day = defineModel<string | null>('day', { required: true })
const time = defineModel<string | null>('time', { required: true })
const { t } = useI18n()
const words = useWords()
</script>

<template>
  <div class="two">
    <Field :label="label ?? t('chat.send.day')" :error="errors['day']" required><DateField v-model="day" name="day" region="de" :min="dayOf(words.now())" /></Field>
    <Field :label="t('chat.send.time')" :error="errors['time']" required><TimeField v-model="time" name="time" /></Field>
  </div>
</template>

<style scoped>
.two { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--ui-space-3); }
</style>
