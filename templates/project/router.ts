// The app's routes and the sign-in guard.
// Route meta `page`, `title`, `intent` feed app-map.json (scripts/app-map.ts imports `routes`), so
// this module must load without a DOM: components are lazy imports, the router is made in
// createAppRouter. `public: true` routes need no identity.
import { shallowRef, watch } from 'vue'
import { createRouter, createWebHistory, isNavigationFailure, NavigationFailureType, type LocationQueryValue, type RouteLocationNormalized, type RouteRecordRaw, type Router, type RouterScrollBehavior } from 'vue-router'
import { feedback } from './feedback'
import { providers, session } from './session'
import { loadAnew } from './ui/outdated'
import { hasRole, safeRedirect } from './ui/session'
import { toast } from './ui/Toast/toast'
import type { LoginAnswer, LoginCredentials } from './ui/blocks/LoginForm/LoginForm.vue'

declare module 'vue-router' {
  interface RouteMeta {
    page?: string
    title?: string
    intent?: string
    public?: boolean
    /** Only for who has this role: nobody else gets there. The server refuses the data all the same. */
    role?: string
  }
}

type Redirect = LocationQueryValue | LocationQueryValue[] | undefined

type Landing = Awaited<ReturnType<RouterScrollBehavior>>

let router: Router | undefined

/**
 * The one sign-out, read by the guards and the shell: `asking` while the guards decide, `ending`
 * while the logout request is out, `slow` once it has had no answer for 10 s.
 */
export const signOutState = shallowRef<'idle' | 'asking' | 'ending' | 'slow'>('idle')
/** The logout request's outcome: true when nobody is signed in afterwards. */
let ending: Promise<boolean> | undefined
/** Turns a sign-out still under way after 10 s `slow`, whatever it waits on (the request, the screen's chunk). */
let patience: ReturnType<typeof setTimeout> | undefined

/** LoginPage's login: the session's login, then back to where the guard came from. */
async function login(credentials: LoginCredentials, redirect: Redirect): Promise<LoginAnswer> {
  const answer = await session.login(credentials)
  // `totp_setup`: TOTP is required and not enrolled; route to the app's enrolment screen here once it exists.
  if (answer.challenge === undefined) await router?.replace(safeRedirect(redirect))
  return answer
}

/** DevLogin's login (development builds only, see LoginRoute.vue): the dev user, then back. */
export async function devLogin(id: string, redirect: Redirect): Promise<void> {
  await session.devLogin(id)
  await router?.replace(safeRedirect(redirect))
}

/**
 * LoginPage's props for the way back in `redirect`; LoginRoute.vue binds them. "Forgot password?" and
 * "Imprint" show once `forgot` and `imprint` say here where they lead; give `forgot` the way back, too
 * (`{ name: 'auth.forgot', query: { redirect } }`), and that screen its `loginRoute`. govengers/auth has no
 * change-password route: once the app has its own call, add `change` here and a `changePassword`
 * route (LoginPage card).
 */
export const loginProps = (redirect: Redirect) => ({
  login: (credentials: LoginCredentials) => login(credentials, redirect),
  providers: providers.map((provider) => ({ name: provider.name, label: provider.label, href: session.loginHref(provider, redirect) })),
})

export const routes: RouteRecordRaw[] = [
  {
    path: '/login', name: 'auth.login', component: () => import('./LoginRoute.vue'),
    meta: { page: 'auth.login', title: 'Sign in', intent: 'Sign in', public: true },
  },
  {
    path: '/logged-out', name: 'auth.loggedOut', component: () => import('./LoginRoute.vue'),
    props: { state: 'loggedOut' },
    // After the leave guards and every beforeEach, before this route's chunk loads, the request goes
    // out at once; so a guard that asks the user belongs there, not in beforeResolve. While a
    // sign-out asks, any navigation to this route that gets through starts it, and a guard must
    // answer every question it asks: one left open keeps the sign-out asking until a reload.
    beforeEnter: () => {
      if (signOutState.value === 'asking') void endSession()
    },
    meta: { page: 'auth.loggedOut', title: 'Signed out', intent: 'See that the session ended', public: true },
  },
  {
    path: '/', name: 'home', component: () => import('./pages/Home/Home.vue'),
    meta: { page: 'home', title: 'Home', intent: 'Start here' },
  },
  ...(feedback.users ? [{
    path: '/feedback', name: 'feedback.list', component: () => import('./pages/Feedback/Feedback.vue'),
    meta: { page: 'feedback.list', title: 'Feedback', intent: 'Read what users sent and decide what becomes of it', role: 'admin' },
  }] : []),
]

/** The top bar's height in px, whatever length the preset gave `--ui-topbar-h`. */
function topbarHeight(): number {
  const probe = document.body.appendChild(document.createElement('div'))
  probe.style.position = 'absolute'
  probe.style.height = 'var(--ui-topbar-h)'
  const height = probe.getBoundingClientRect().height
  probe.remove()
  return height
}

/**
 * Rows arrive after the navigation, on a first load the page itself does: waits until the place is there, at most 1 s.
 * A newer navigation or a reader who scrolled meanwhile ends the wait without a scroll.
 */
function onceThere(to: RouteLocationNormalized, there: () => boolean, place: () => Landing): Promise<Landing> {
  const startY = window.scrollY
  const until = performance.now() + 1000
  return new Promise((resolve) => {
    const check = (now: number): void => {
      if (router?.currentRoute.value !== to || window.scrollY !== startY) resolve(false)
      else if (there() || now >= until) resolve(place())
      else requestAnimationFrame(check)
    }
    check(performance.now())
  })
}

/**
 * Back and forward return to the saved position, a hash lands below the sticky top bar, a change
 * of the query alone (a filter, a tab, a page number) stays where it is, anything else starts at
 * the top. Touches the DOM only when called, so app-map.ts can still import this module.
 */
const scrollBehavior: RouterScrollBehavior = (to, from, saved) => {
  // A page still too short would clamp the position.
  if (saved) return onceThere(to, () => document.documentElement.scrollHeight >= saved.top + window.innerHeight, () => saved)
  if (to.path === from.path && (to.hash === from.hash || to.hash === '')) return false
  if (to.hash) return onceThere(to, () => document.getElementById(to.hash.slice(1)) !== null, () => ({ el: to.hash, top: topbarHeight() }))
  return { top: 0 }
}

/** The router with the guard: a route that is not public needs an identity, else the login page with the way back; one with a role needs that, too. */
export function createAppRouter(): Router {
  router = createRouter({ history: createWebHistory(), routes, scrollBehavior })
  // A page whose file a release took away comes with the new version; `logout` loads its own once the session has ended.
  loadAnew(router, (to) => { if (to.name !== 'auth.loggedOut') location.assign(to.fullPath) })
  // vue-router notes the place as the page goes (pagehide), which Chrome and Firefox drop on a reload: it is noted before that, too.
  window.addEventListener('beforeunload', () => {
    if (history.state) history.replaceState({ ...history.state, scroll: { left: window.scrollX, top: window.scrollY } }, '')
  })
  router.beforeEach((to) => {
    // Signed in and not signing out: the signed-out screen would not be true.
    if (to.name === 'auth.loggedOut' && session.identity.value !== null && signOutState.value === 'idle') return { name: 'home' }
    if (to.meta.public === true) return true
    if (session.identity.value === null) return { name: 'auth.login', query: { redirect: to.fullPath } }
    return to.meta.role === undefined || hasRole(session.identity.value, to.meta.role) ? true : { name: 'home' }
  })
  // The signed-out screen with somebody signed in and no sign-out running (another tab signed in,
  // or the way back after a refused logout was refused too): home.
  watch([session.identity, signOutState], ([now, state]) => {
    if (now === null || state !== 'idle') return
    const { name, query } = router!.currentRoute.value
    if (name === 'auth.loggedOut') void router!.replace({ name: 'home' })
    // Somebody is signed in after all: the server had not answered when the page opened, or it was in another tab.
    if (name === 'auth.login') void router!.replace(safeRedirect(query['redirect']))
  })
  return router
}

/**
 * Sign out from the shell. The signed-out route comes first, so a leave guard can keep the user,
 * their edits and the session; whatever else becomes of that navigation (a lost chunk, a throwing
 * guard, a link or Back meanwhile), the session ends. One at a time: a second click joins the first.
 * `t` is the shell's translation (this module has no i18n of its own): it words the refusal's toast.
 */
export async function logout(t: (key: string) => string): Promise<void> {
  if (signOutState.value !== 'idle') return
  try {
    signOutState.value = 'asking'
    const from = router?.currentRoute.value.fullPath
    // A redirect provider's logout leaves for the provider (ui/session.ts): no load of ours may cancel it.
    const owner = session.identity.value?.impersonator ?? session.identity.value
    const leaves = providers.some((provider) => provider.name === owner?.provider)
    // A refusal resolves with an aborted NavigationFailure; a lost chunk or a throwing guard rejects.
    const refused = await router?.replace({ name: 'auth.loggedOut' }).then((failure) => isNavigationFailure(failure, NavigationFailureType.aborted), () => false)
    if (refused && ending === undefined) return
    if (!(await endSession())) {
      if (from !== undefined && router?.currentRoute.value.name === 'auth.loggedOut') await router.replace(from).catch(() => undefined)
      toast({ message: t('ui.signOutFailed'), variant: 'danger', action: { label: t('ui.retry'), run: () => void logout(t) } })
    } else if (!leaves && router?.currentRoute.value.name !== 'auth.loggedOut') {
      // A page reached meanwhile or a lost chunk: a full load drops it and every state of the old identity.
      location.assign('/logged-out')
    }
  } finally {
    clearTimeout(patience)
    ending = undefined
    signOutState.value = 'idle'
  }
}

/** Sends the logout once per sign-out (from `beforeEnter` or after the navigation) and starts the patience. */
function endSession(): Promise<boolean> {
  if (ending !== undefined) return ending
  signOutState.value = 'ending'
  patience = setTimeout(() => (signOutState.value = 'slow'), 10_000)
  ending = sendLogout()
  return ending
}

/** True when nobody is signed in afterwards, also after a refusal that left nobody (a 401); a throw counts as a refusal. */
async function sendLogout(): Promise<boolean> {
  try {
    await session.logout()
  } catch (error) {
    console.error('session: logout failed', error)
  }
  return session.identity.value === null
}
