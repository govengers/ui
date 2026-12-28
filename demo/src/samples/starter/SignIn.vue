<script setup lang="ts">
// The sign-in recipe, and under it how a visitor gets in.
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import LoginPage from '../../../../pages/LoginPage/LoginPage.vue'
import BrandPanel from '../../../../ui/BrandPanel/BrandPanel.vue'
import Button from '../../../../ui/Button/Button.vue'
import type { LoginCredentials } from '../../../../ui/blocks/LoginForm/LoginForm.vue'
import { useSample } from '../sample'
import { companyName, signIn, signInAs, suggested } from './session'

const { t, mergeLocaleMessage } = useI18n({ useScope: 'global' })
const router = useRouter()
const route = useRoute()
const { look } = useSample()
const person = suggested()

// LoginPage brings its texts with a placeholder for the product's name; ours goes over it.
onMounted(() => { for (const locale of ['en', 'de']) mergeLocaleMessage(locale, { auth: { app: companyName.value } }) })

const enter = (): Promise<unknown> => {
  const { redirect } = route.query
  return router.replace(typeof redirect === 'string' && redirect.startsWith('/') ? redirect : '/')
}
async function login(credentials: LoginCredentials): Promise<void> {
  await signIn(credentials)
  await enter()
}
function take(): void {
  signInAs(person)
  void enter()
}
</script>

<template>
  <LoginPage :login="login" version="1.4.0">
    <template #after>
      <section class="how">
        <p>{{ t('starter.signIn.how') }}</p>
        <Button block @click="take">{{ t('starter.signIn.as', { name: person.name }) }}</Button>
        <p>{{ t('starter.signIn.or', { name: person.name.split(' ')[0], email: person.email }) }}</p>
      </section>
    </template>
    <template v-if="look.pattern !== 'none'" #aside>
      <BrandPanel :pattern="look.pattern"><strong class="ui-display">{{ companyName }}</strong><p class="line ui-display">{{ t('starter.signIn.line') }}</p></BrandPanel>
    </template>
  </LoginPage>
</template>

<style scoped>
.how { display: grid; gap: var(--ui-space-3); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.line { max-width: 14ch; margin-top: auto; font-size: var(--ui-text-3xl); line-height: 1.05; }
</style>
