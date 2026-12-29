<script setup lang="ts">
// A short form in the place of a record's details: what to choose, and at the foot of the pane, always in
// sight, one button that says what happens, the reason when it did not, and the way back.
import { useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import PaneFoot from '../../../../../ui/Panes/PaneFoot.vue'
import { useShortcuts } from '../../../../../ui/shortcuts'
import { useSubmit } from '../../../../../ui/submit'
import { forgetsRefusal } from './refusal'

const { quiet = false, ...props } = defineProps<{
  title: string
  submitLabel: string
  action: string
  send: () => Promise<unknown>
  /** What it would send as it stands: a refusal is about that, and goes when it is something else. */
  about: unknown
  /** Something else on the page is the main thing to do. */
  quiet?: boolean
}>()
const emit = defineEmits<{ done: []; back: [] }>()
defineSlots<{ /** `errors`: what is wrong with a field, by its `name`, for the Field around it. */ default: (scope: { errors: Readonly<Record<string, string>> }) => unknown; /** Over the buttons: what one has to see while one chooses. */ sum?: () => unknown; /** In the place of Back. */ other?: () => unknown }>()
const { t } = useI18n()
const submission = useSubmit(async () => {
  await props.send()
  emit('done')
})
const { form, busy, error, errors } = submission
forgetsRefusal(submission, () => props.about)
const root = useTemplateRef<HTMLFormElement>('root')
useShortcuts(() => props.title, () => [{ keys: 'mod+enter', label: props.submitLabel, inFields: true, run: () => root.value?.requestSubmit() }])
</script>

<template>
  <form ref="root" class="pane-form" v-bind="form" :aria-label="title" @keydown.escape.stop.prevent="emit('back')">
    <h3>{{ title }}</h3>
    <slot :errors="errors" />
    <PaneFoot class="foot">
      <slot name="sum" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <Button type="submit" :variant="quiet ? 'secondary' : 'primary'" :data-action="action" :loading="busy">{{ submitLabel }}</Button>
      <slot name="other"><Button variant="ghost" @click="emit('back')">{{ t('accounting.bank.find.back') }}</Button></slot>
    </PaneFoot>
  </form>
</template>

<style scoped>
/* As high as the pane, so that its foot is the foot of the pane. */
.pane-form { flex: 1; display: flex; flex-direction: column; gap: var(--ui-space-4); }
.pane-form > :not(.foot) { inline-size: 100%; max-inline-size: 40rem; }
.pane-form h3 { margin: 0; font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
.error { flex: 1 0 100%; margin: 0; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
