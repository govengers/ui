import { createApp } from 'vue'
import { createI18n } from 'vue-i18n'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import '../../ui/tokens.css'
import '../../ui/base.css'
import '../../ui/motion.css'
import { messages } from '../../ui/messages'
import App from './App.vue'
import AppFrame from './app/AppFrame.vue'
import DemoPage from './DemoPage.vue'
import Home from './Home.vue'
import Looks from './Looks.vue'
import { looks, type Look } from './looks'
import { appLook, brandLooks, ready } from './presets'
import { plugin as live } from './fake/live'
import { installFeedbackBuffer } from '../../ui/blocks/FeedbackCapture/feedback'

// First, so FeedbackCapture's report holds the console lines and failed requests of every demo.
installFeedbackBuffer()

const base = import.meta.env.BASE_URL
const look = appLook === undefined ? undefined : [...brandLooks, ...looks].find(each => each.preset === appLook)

/** The demonstrator: every piece on a page of its own. */
const pieces: RouteRecordRaw[] = [
  { path: '/', component: Home },
  { path: '/looks', component: Looks },
  { path: '/:group(.+)/:name', component: DemoPage, props: true },
]
/** One look as a whole application, with the route names and paths the page recipes link to. */
const application = (each: Look): RouteRecordRaw[] => [
  { path: '/', name: 'home', component: { Dashboard: () => import('../../pages/Dashboard/Dashboard.vue'), FigureDashboard: () => import('../../pages/FigureDashboard/FigureDashboard.vue'), MosaicDashboard: () => import('../../pages/MosaicDashboard/MosaicDashboard.vue') }[each.dashboard] },
  { path: '/customers', name: 'customers.list', component: { ListPage: () => import('../../pages/ListPage/ListPage.vue'), Directory: () => import('../../pages/Directory/Directory.vue') }[each.list] },
  { path: '/customers/:id', name: 'customers.detail', component: () => import('../../pages/DetailPage/DetailPage.vue'), props: true },
  { path: '/orders', name: 'orders.list', component: () => import('./app/OrdersPage.vue') },
  { path: '/orders/:id', redirect: { name: 'orders.list' } },
  { path: '/settings', name: 'settings', component: () => import('../../pages/SettingsPage/SettingsPage.vue') },
  { path: '/login', name: 'auth.login', component: () => import('./app/SignIn.vue'), props: { look: each }, meta: { public: true } },
  { path: '/:rest(.*)', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(look ? `${base}app/${look.preset}/` : base),
  routes: look ? application(look) : pieces,
})

const locale = localStorage.getItem('demo.locale') === 'de' ? 'de' : 'en'
document.documentElement.lang = locale
const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages })

const app = createApp(look ? AppFrame : App, look ? { look } : {}).use(router).use(i18n).use(live)
void ready.then(() => app.mount('#app'))
