<script setup lang="ts">
// The foot of every request: a word, and the answers. All kinds of request are answered the same
// way and at the same place, so that four answers are four presses. An answer that needs a word
// says so at the field; what was typed goes along with any answer. The page sees that the request is
// gone and brings the next one.
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Kbd from '../../../../../ui/Kbd/Kbd.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import { ariaKeys, useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { useSteady } from '../parts/steady'

export interface Choice {
  /** The call it sends. */
  action: string
  label: string
  /** What is said when the word is missing; without it the word is optional. */
  missing?: string | undefined
  run: (word: string) => Promise<unknown>
}
const { t } = useI18n()
const props = defineProps<{ label: string; first: Choice; second?: Choice | undefined }>()
/** What was typed; the page keeps it while somebody looks at another request. */
const word = defineModel<string | undefined>({ default: '' })

const field = useTemplateRef<InstanceType<typeof Textarea>>('field')
const chosen = ref<Choice>()
const missing = ref('')
watch(word, () => { missing.value = '' })
const { submit, busy, error } = useSubmit(async () => {
  await chosen.value!.run((word.value ?? '').trim())
})

const steady = useSteady(() => props.first.label)
async function answer(choice: Choice): Promise<void> {
  if (busy.value || !steady()) return
  chosen.value = choice
  missing.value = choice.missing !== undefined && (word.value ?? '').trim() === '' ? choice.missing : ''
  if (missing.value !== '') return field.value?.focus()
  await submit()
}
const choices = computed(() => [props.first, ...(props.second ? [props.second] : [])])
useShortcuts(() => t('projects.nav.today'), () => [{ keys: 'mod+enter', label: props.first.label, run: () => answer(props.first), inFields: true }])
</script>

<template>
  <div class="answer">
    <Field :label="label" hide-label :error="missing || error || undefined"><Textarea ref="field" v-model="word" name="text" :rows="1" :placeholder="label" /></Field>
    <div class="choices">
      <Button v-for="(choice, at) in choices" :key="choice.label" :variant="at === 0 ? 'primary' : 'secondary'" :data-action="choice.action" :loading="busy && chosen === choice" :disabled="busy && chosen !== choice" :aria-keyshortcuts="at === 0 ? ariaKeys('mod+enter') : undefined" @click="answer(choice)">
        {{ choice.label }} <Kbd v-if="at === 0" keys="mod+enter" hint />
      </Button>
    </div>
  </div>
</template>

<style scoped>
.answer { display: grid; gap: var(--ui-space-3); }
.choices { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
@container pane (max-width: 36rem) { .choices > * { flex: 1 1 auto; } }
</style>
