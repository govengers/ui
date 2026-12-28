<script setup lang="ts">
// "Forgot password?" of the sign-in page leads here.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppShell from '../../../../ui/AppShell/AppShell.vue'
import Banner from '../../../../ui/Banner/Banner.vue'
import Button from '../../../../ui/Button/Button.vue'
import Field from '../../../../ui/Field/Field.vue'
import Input from '../../../../ui/Input/Input.vue'
import Page from '../../../../ui/Page/Page.vue'
import PageHeader from '../../../../ui/PageHeader/PageHeader.vue'
import { useSubmit } from '../../../../ui/submit'
import { companyName } from './session'

const { t } = useI18n()
const email = ref('')
const sent = ref<string>()
const { form, errors, busy } = useSubmit(async () => {
  await new Promise((resolve) => setTimeout(resolve, 300)) // as long as a real server thinks
  sent.value = email.value.trim()
})
</script>

<template>
  <AppShell bare :title="companyName">
    <Page data-page="auth.forgot" width="content">
      <PageHeader :title="t('starter.forgot.title')" :subtitle="t('starter.forgot.text')" :back="{ name: 'auth.login' }" :back-label="t('starter.forgot.back')" />
      <Banner v-if="sent" variant="success">{{ t('starter.forgot.sent', { email: sent }) }}</Banner>
      <form class="form" v-bind="form">
        <Field :label="t('starter.forgot.email')" :error="errors['email']" required>
          <Input v-model="email" type="email" name="email" autocomplete="email" />
        </Field>
        <Button type="submit" variant="primary" data-action="requestPasswordReset" :loading="busy">{{ t('starter.forgot.send') }}</Button>
      </form>
    </Page>
  </AppShell>
</template>

<style scoped>
.form { display: grid; justify-items: start; gap: var(--ui-space-4); max-width: 26rem; }
.form > :first-child { width: 100%; }
</style>
