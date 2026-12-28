<script setup lang="ts">
// LoginCode: the second step of LoginForm. Who is signing in, one wide field for the code, which takes
// it as it was copied and goes on by itself after a paste, and the way over a backup code.
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import { codePattern, digitsOf, isCode, putIn } from './login'

defineProps<{
  identifier: string
  error?: string | undefined
}>()
/** The digits of the app, or a backup code as it was typed. */
const code = defineModel<string>({ required: true })
const backup = defineModel<boolean>('backup', { required: true })
const emit = defineEmits<{ back: []; complete: [] }>()
const { t } = useI18n()

const input = useTemplateRef<InstanceType<typeof Input>>('input')
const focus = async (): Promise<void> => {
  await nextTick()
  input.value?.focus()
}
onMounted(focus)
watch(backup, focus)

function take(value: string): void {
  const next = backup.value ? value.trim() : digitsOf(value)
  // Pasted or filled in as a whole: there is nothing left to do. Typed by hand, the person decides.
  const whole = !backup.value && isCode(next) && putIn(code.value, next) > 1
  code.value = next
  const element = input.value?.input
  if (element && element.value !== next) element.value = next
  if (whole) void nextTick(() => emit('complete'))
}
defineExpose({ select: () => input.value?.select() })
</script>

<template>
  <p class="ui-login-code__who">
    <span>{{ t('ui.loginAs') }} <strong>{{ identifier }}</strong></span>
    <button type="button" class="ui-login-code__back" @click="emit('back')">{{ t('ui.loginNotYou') }}</button>
  </p>
  <!-- For password managers: whose code this is. -->
  <input type="text" name="username" autocomplete="username" :value="identifier" hidden readonly>
  <Field :key="String(backup)" :label="backup ? t('ui.backupCode') : t('ui.verificationCode')" :hint="backup ? t('ui.backupCodeHint') : t('ui.verificationCodeHint')" :error="error">
    <Input
      ref="input"
      class="ui-login-code__input"
      :model-value="code"
      name="code"
      size="lg"
      required
      autocapitalize="none"
      spellcheck="false"
      :inputmode="backup ? 'text' : 'numeric'"
      :autocomplete="backup ? 'off' : 'one-time-code'"
      :pattern="backup ? undefined : codePattern"
      :title="backup ? undefined : t('ui.codeDigits')"
      @update:model-value="take"
    />
  </Field>
</template>

<style scoped>
.ui-login-code__who { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-login-code__who strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.ui-login-code__back { padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: var(--ui-accent); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
@media (pointer: coarse) {
  .ui-login-code__back { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
/* One figure is as wide as the other, and large enough to compare it with the phone. */
.ui-login-code__input { font-family: var(--ui-font-mono); font-size: var(--ui-text-xl); }
</style>
