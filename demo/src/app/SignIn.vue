<script setup lang="ts">
// The demo application's sign-in: any user name with the password "secret" goes on to the start page.
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import LoginPage from '../../../pages/LoginPage/LoginPage.vue'
import BrandPanel from '../../../ui/BrandPanel/BrandPanel.vue'
import type { LoginCredentials } from '../../../ui/blocks/LoginForm/LoginForm.vue'
import type { Look } from '../looks'

defineProps<{ look: Look }>()
const router = useRouter()
const { locale } = useI18n()
async function login(credentials: LoginCredentials): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, 300))
  if (credentials.password !== 'secret') throw Object.assign(new Error('invalid_credentials'), { code: 'invalid_credentials' })
  await router.push('/')
}
</script>

<template>
  <LoginPage :login="login" version="1.4.0">
    <template v-if="look.pattern !== 'none'" #aside>
      <BrandPanel :pattern="look.pattern"><strong class="ui-display">Acme</strong><p class="line ui-display">{{ locale === 'de' ? 'Jede Bestellung, vom Angebot bis zur Lieferung.' : 'Every order, from quote to delivery.' }}</p></BrandPanel>
    </template>
  </LoginPage>
</template>

<style scoped>
.line { max-width: 14ch; margin-top: auto; font-size: var(--ui-text-3xl); line-height: 1.05; }
</style>
