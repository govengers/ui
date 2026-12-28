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
import { companyName } from './session'

const { t } = useI18n()
const email = ref('')
const missing = ref(false)
const sent = ref<string>()
function send(): void {
  missing.value = email.value.trim() === ''
  sent.value = missing.value ? undefined : email.value.trim()
}
</script>

<template>
  <AppShell bare :title="companyName">
    <Page data-page="auth.forgot" width="content">
      <PageHeader :title="t('starter.forgot.title')" :subtitle="t('starter.forgot.text')" :back="{ name: 'auth.login' }" :back-label="t('starter.forgot.back')" />
      <Banner v-if="sent" variant="success">{{ t('starter.forgot.sent', { email: sent }) }}</Banner>
      <form class="form" novalidate @submit.prevent="send">
        <Field :label="t('starter.forgot.email')" :error="missing ? t('starter.forgot.required') : undefined" required>
          <Input v-model="email" type="email" name="email" autocomplete="email" />
        </Field>
        <Button type="submit" variant="primary" data-action="requestPasswordReset">{{ t('starter.forgot.send') }}</Button>
      </form>
    </Page>
  </AppShell>
</template>

<style scoped>
.form { display: grid; justify-items: start; gap: var(--ui-space-4); max-width: 26rem; }
.form > :first-child { width: 100%; }
</style>
