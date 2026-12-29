<script setup lang="ts">
// LoginCode: the second step of LoginForm. Who is signing in, one field for the code with a dash for every
// digit that is still to come, and the way over a backup code. It is one real input, so it takes the code
// as it was copied, as a phone fills it in, and goes on by itself when it came in one piece.
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Field from '../../Field/Field.vue'
import Input from '../../Input/Input.vue'
import { codePattern, digitsOf, isCode, putIn } from './login'

const { digits, busy } = defineProps<{
  identifier: string
  /** How many the code has. */
  digits: number
  error?: string | undefined
  /** A code is being looked at: who it is for does not change meanwhile. */
  busy?: boolean | undefined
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

/** The input says what the code is, also where it had taken something else. */
function put(value: string): void {
  const element = input.value?.input
  if (element && element.value !== value) element.value = value
}

let pasted = false
/** One that differs from the last in a single digit looks like a key that was pressed. */
function paste(): void {
  pasted = true
  setTimeout(() => (pasted = false))
}
function take(value: string): void {
  // One is on its way: a second one would go nowhere, and the answer about the first would stand under it.
  if (busy) return put(code.value)
  let next = backup.value ? value.trim() : digitsOf(value)
  // A phone fills it in without a paste: several at once.
  const together = pasted || putIn(code.value, next) > 1
  // A key too many adds nothing; what was put in as a whole and is too long is not cut into another code.
  if (!backup.value && !together && next.length > Math.max(digits, code.value.length)) next = code.value
  // As a whole: there is nothing left to do. Typed by hand, the person decides.
  const whole = !backup.value && together && isCode(next, digits)
  code.value = next
  put(next)
  if (whole) void nextTick(() => emit('complete'))
}
defineExpose({ select: () => input.value?.select() })
</script>

<template>
  <p class="ui-login-code__who">
    <span>{{ t('ui.loginAs') }} <strong>{{ identifier }}</strong></span>
    <button type="button" class="ui-login-code__back" :disabled="busy" @click="emit('back')">{{ t('ui.loginNotYou') }}</button>
  </p>
  <!-- For password managers: whose code this is. -->
  <input type="text" name="username" autocomplete="username" :value="identifier" hidden readonly>
  <Field :key="String(backup)" :label="backup ? t('ui.backupCode') : t('ui.verificationCode')" :hint="error ? undefined : backup ? t('ui.backupCodeHint') : t('ui.verificationCodeHint', { n: digits })" :error="error" class="ui-login-code__field">
    <Input
      ref="input"
      class="ui-login-code__input"
      :class="{ 'ui-login-code__input--dashes': !backup }"
      :style="{ '--ui-code-digits': digits, '--ui-code-typed': Math.min(code.length, digits) }"
      :model-value="code"
      name="code"
      size="lg"
      required
      autocapitalize="none"
      spellcheck="false"
      :inputmode="backup ? 'text' : 'numeric'"
      :autocomplete="backup ? 'off' : 'one-time-code'"
      :pattern="backup ? undefined : codePattern(digits)"
      :title="backup ? undefined : t('ui.codeDigits', { n: digits })"
      @paste="paste"
      @update:model-value="take"
    />
  </Field>
</template>

<style scoped>
.ui-login-code__who { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 var(--ui-space-3); color: var(--ui-ink-2); font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
.ui-login-code__who strong { color: var(--ui-ink); font-weight: var(--ui-weight-semibold); }
.ui-login-code__back:disabled { color: var(--ui-disabled-ink); }
.ui-login-code__back { padding: 0; background: none; border: 0; border-radius: var(--ui-radius-sm); color: var(--ui-link); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 0.15em; }
@media (pointer: coarse) {
  .ui-login-code__back { min-width: var(--ui-touch-min); min-height: var(--ui-touch-min); margin-block: calc((1lh - var(--ui-touch-min)) / 2); }
}
/* What was wrong takes the place of the hint: the button under it stays where it is. */
.ui-login-code__field :deep(:is(.ui-field__hint, .ui-field__error)) { min-height: calc(var(--ui-text-sm) * var(--ui-leading)); }
/* One figure is as wide as the other, and large enough to compare it with the phone. */
.ui-login-code__input { font-family: var(--ui-font-mono); font-size: var(--ui-text-xl); }
/* Every digit has a place of its own, in the middle of the box: --_place wide, 1ch of it the digit. The
   caret behind the last one needs a place too, or the browser scrolls the first digit away. */
.ui-login-code__input--dashes {
  --_place: min(1.75em, 100cqi / (var(--ui-code-digits) + 1));
  container: ui-login-code / inline-size;
  justify-content: center;
  direction: ltr;
}
.ui-login-code__input--dashes :deep(.ui-control__native) {
  flex: none;
  width: calc((var(--ui-code-digits) + 1) * var(--_place));
  margin-inline-start: var(--_place);
  padding-inline: calc((var(--_place) - 1ch) / 2) 0;
  font-size: min(1em, 130cqi / (var(--ui-code-digits) + 1));
  letter-spacing: calc(var(--_place) - 1ch);
  background: repeating-linear-gradient(to right, transparent 0 calc(var(--_place) / 5), var(--ui-border-strong) 0 calc(var(--_place) * 0.8), transparent 0 var(--_place)) no-repeat calc(var(--ui-code-typed) * var(--_place)) 74% / calc((var(--ui-code-digits) - var(--ui-code-typed)) * var(--_place)) 2px;
}
</style>
