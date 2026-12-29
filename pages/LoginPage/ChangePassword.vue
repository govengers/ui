<script setup lang="ts">
// Changes the password of whoever is signed in. The new one is asked for once: Input shows it on a press,
// which finds a slip better than typing it blind a second time. Afterwards the form is gone; emptied, its
// fields would read as wrong.
import { nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RouteLocationRaw } from 'vue-router'
import Banner from '../../ui/Banner/Banner.vue'
import Button from '../../ui/Button/Button.vue'
import Card from '../../ui/Card/Card.vue'
import Field from '../../ui/Field/Field.vue'
import Input from '../../ui/Input/Input.vue'
import { goOnAt, hold } from '../../ui/focus'
import { useSubmit } from '../../ui/submit'

const props = defineProps<{ change: (passwords: { currentPassword: string; newPassword: string }) => Promise<void>; home: RouteLocationRaw }>()
const { t } = useI18n()
const passwords = reactive({ currentPassword: '', newPassword: '' })
const changed = ref(false)
const root = useTemplateRef<HTMLElement>('root')
const { form, busy, error, errors } = useSubmit(async () => {
  // Some password managers write into a field without telling anybody.
  for (const name of ['currentPassword', 'newPassword'] as const) passwords[name] = root.value?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value ?? passwords[name]
  await props.change({ ...passwords })
  Object.assign(passwords, { currentPassword: '', newPassword: '' })
  changed.value = true
  await nextTick()
  // What has happened is read out first, then the way on.
  const title = root.value?.querySelector<HTMLElement>('.ui-card__title')
  if (title) hold(title)
})
onMounted(() => document.activeElement === document.body && goOnAt(root.value))
</script>

<template>
  <div ref="root">
    <Card v-if="changed" :title="t('auth.changePassword.changed')" :description="t('auth.changePassword.changedText')" as="section">
      <Button variant="primary" block :to="home">{{ t('auth.changePassword.goOn') }}</Button>
    </Card>
    <Card v-else :title="t('auth.changePassword.title')" as="section">
      <form class="stack" method="post" v-bind="form">
        <Field :label="t('auth.changePassword.currentPassword')" :error="errors.currentPassword">
          <Input v-model="passwords.currentPassword" type="password" name="currentPassword" required autocomplete="current-password" :readonly="busy" />
        </Field>
        <Field :label="t('auth.changePassword.newPassword')" :hint="t('auth.changePassword.newPasswordHint')" :error="errors.newPassword">
          <Input v-model="passwords.newPassword" type="password" name="newPassword" required autocomplete="new-password" minlength="12" :readonly="busy" />
        </Field>
        <Button type="submit" variant="primary" block data-action="changePassword" :loading="busy">{{ t('auth.changePassword.submit') }}</Button>
        <Banner v-if="error" variant="danger">{{ error }}</Banner>
      </form>
    </Card>
  </div>
</template>

<style scoped>
.stack { display: grid; gap: var(--ui-space-4); }
</style>
