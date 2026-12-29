<script setup lang="ts">
// Asks where to send the link that sets a new password. The answer is the same for an address nobody
// has here: who has an account is nobody else's business.
import { nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import { goOnAt, hold } from '../../ui/focus'
import { useSubmit } from '../../ui/submit'

const props = defineProps<{
  reset: (email: string) => Promise<void>
  loginRoute: RouteLocationRaw
  /** Whose password it is likely to be: the account in the fields of the sign-in. */
  initial?: string | undefined
}>()
const { t } = useI18n()
/** Whoever was typed at the sign-in comes along (LoginForm), and nobody else in their place: a user name, or a field somebody has emptied, leaves this one empty. */
const typed = (history.state as { identifier?: unknown } | null)?.identifier
const known = typeof typed === 'string' ? typed : props.initial ?? ''
const email = ref(known.includes('@') ? known : '')
/** Where the last link went; the form comes back for another try with what was typed. */
const sent = ref<string>()
const root = useTemplateRef<HTMLElement>('root')
const { form, busy, error, errors } = useSubmit(async () => {
  const to = email.value.trim()
  await props.reset(to)
  sent.value = to
  await nextTick()
  // What has happened is read out first, then the way on.
  const title = root.value?.querySelector<HTMLElement>('.ui-card__title')
  if (title) hold(title)
})
onMounted(() => document.activeElement === document.body && goOnAt(root.value))
async function again(): Promise<void> {
  sent.value = undefined
  await nextTick()
  goOnAt(root.value)
}
</script>

<template>
  <div ref="root" class="stack">
    <Card v-if="sent" :title="t('auth.forgotPassword.sentTitle')" :description="t('auth.forgotPassword.sent', { email: sent })" as="section">
      <div class="stack">
        <Button variant="primary" block :to="loginRoute">{{ t('auth.forgotPassword.back') }}</Button>
        <Button variant="ghost" block @click="again">{{ t('auth.forgotPassword.again') }}</Button>
      </div>
    </Card>
    <Card v-else :title="t('auth.forgotPassword.title')" :description="t('auth.forgotPassword.text')" as="section">
      <form class="stack" method="post" v-bind="form">
        <Field :label="t('auth.forgotPassword.email')" :error="errors.email">
          <Input v-model="email" type="email" name="email" required autocomplete="email" enterkeyhint="send" :readonly="busy" />
        </Field>
        <Button type="submit" variant="primary" block data-action="requestPasswordReset" :loading="busy">{{ t('auth.forgotPassword.send') }}</Button>
        <Banner v-if="error" variant="danger">{{ error }}</Banner>
        <Button variant="ghost" block :to="loginRoute">{{ t('auth.forgotPassword.back') }}</Button>
      </form>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-4); }
</style>
