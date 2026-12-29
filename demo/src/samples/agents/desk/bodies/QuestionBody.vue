<script setup lang="ts">
// A question with its answers. An answer is a button, with what follows from it beside it. Where money or a
// limit hangs on it these are all there are; otherwise one can be written. Once it is answered, the one that was chosen has a tick.
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import type { Body } from '../../model'

defineProps<{ body: Extract<Body, { kind: 'question' }>; closed: boolean; /** In words, once there is one. */ answer: string | null; pending: ReadonlySet<string>; error?: { text: string; at?: string | undefined } | null }>()
const text = defineModel<string>('text', { required: true })
const emit = defineEmits<{ decide: [answer: string] }>()
const { t } = useI18n()
</script>

<template>
  <div class="question">
    <ul :aria-label="t('agents.desk.question.choose')">
      <li v-for="option in body.options" :key="option.id">
        <Button v-if="!closed" data-action="decideRequest" :loading="pending.has(option.id)" @click="emit('decide', option.id)">{{ option.label }}</Button>
        <strong v-else-if="option.label === answer" class="chosen"><Icon name="check" size="sm" :label="t('agents.desk.question.chosen')" />{{ option.label }}</strong>
        <span v-else class="not">{{ option.label }}</span>
        <span>{{ option.effect }}</span>
      </li>
    </ul>
    <p v-if="body.note">{{ body.note }}</p>
    <!-- Where payments have stopped there is a foot, and it is said there. -->
    <p v-if="error && error.at !== 'answer' && !body.stopped" class="refused" role="alert">{{ error.text }}</p>
    <form v-if="!closed && !body.stopped && !body.limit && !body.step" novalidate @submit.prevent="emit('decide', '')">
      <Field :label="t('agents.desk.question.own')" :error="error?.at === 'answer' ? error.text : undefined"><Input v-model="text" name="answer" autocomplete="off" /></Field>
      <Button type="submit" data-action="decideRequest" :loading="pending.has('')">{{ t('agents.desk.question.answer') }}</Button>
    </form>
  </div>
</template>

<style scoped>
.question { display: grid; gap: var(--ui-space-5); }
ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--ui-space-3); }
li { display: grid; grid-template-columns: 10rem minmax(0, 1fr); gap: var(--ui-space-4); align-items: center; }
li > :first-child { inline-size: 100%; }
p { margin: 0; color: var(--ui-muted); }
.chosen { display: flex; align-items: center; gap: var(--ui-space-1); }
.not, .not + span { color: var(--ui-muted); }
.refused { color: var(--ui-danger); }
form { display: grid; grid-template-columns: minmax(0, 26rem) auto; justify-content: start; align-items: end; gap: var(--ui-space-2); }
@container (max-width: 34rem) {
  li { grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-1); }
  form { grid-template-columns: minmax(0, 1fr) auto; }
}
</style>
