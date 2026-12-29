<script setup lang="ts">
// The login and signed-out routes: LoginPage wired to the session, and in
// development builds DevLogin under the form. Goes to src/LoginRoute.vue. `import.meta.env.DEV`
// is the constant false in `vite build`, so the DevLogin chunk never reaches a production bundle.
import { computed, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LoginPage from './pages/LoginPage/LoginPage.vue'
import { devLogin, loginProps } from './router'
import { session } from './session'
import { safeRedirect } from './ui/session'

defineProps<{ state?: 'login' | 'loggedOut' | undefined }>()

const DevLogin = import.meta.env.DEV ? defineAsyncComponent(() => import('./ui/blocks/DevLogin/DevLogin.vue')) : undefined
const route = useRoute()
const redirect = computed(() => route.query['redirect'])
const router = useRouter()
/** Where the way back leads, by the title of its route: the form says so. */
const next = computed(() => (redirect.value ? router.resolve(safeRedirect(redirect.value)).meta.title : undefined))
const page = computed(() => loginProps(redirect.value))
</script>

<template>
  <LoginPage name="%NAME%" :state="state ?? 'login'" :ended="'ended' in route.query" :next="next" v-bind="page">
    <template v-if="DevLogin && state !== 'loggedOut'" #after>
      <component :is="DevLogin" :users="session.devUsers" :login="(id: string) => devLogin(id, redirect)" />
    </template>
  </LoginPage>
</template>
