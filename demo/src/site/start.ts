// The site of the collection. Its parts are loaded with their pages; the fake server of the demos
// comes with the first page that needs it (live.ts).
import { createApp, watch } from 'vue'
import { createI18n } from 'vue-i18n'
import { createRouter } from 'vue-router'
import { messages } from '../../../ui/messages'
import { loadAnew } from '../../../ui/outdated'
import { keepPlaceOnReload, whenItIsThere } from '../landing'
import { dressedHistory } from '../samples/address'
import { ready } from '../presets'
import { addressKeys, density, look, settingsFor, theme } from './appearance'
import { followRoute, scroll } from './frame/arrive'
import SiteFrame from './frame/SiteFrame.vue'
import { followLinks } from './links'
import { hostLive } from './live'
import { spendAutofocus } from './pieces/quiet'
import { routes } from './routes'

export async function start(): Promise<void> {
  const router = createRouter({
    history: dressedHistory(import.meta.env.BASE_URL, settingsFor, settingsFor, addressKeys),
    routes,
    // A page that was loaded anew is as long as it was once its parts are there.
    scrollBehavior: (to, from, saved) => (saved ? whenItIsThere(saved, () => router.currentRoute.value === to) : scroll(to, from, saved)),
  })
  keepPlaceOnReload()
  loadAnew(router)
  // The site speaks English; the pieces can speak German too, which their pages offer.
  const i18n = createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages })
  const app = createApp(SiteFrame).use(i18n)
  hostLive(app)
  followRoute(router)
  followLinks(router)
  app.use(router)
  await Promise.all([ready, router.isReady()])
  app.mount('#app')
  spendAutofocus()

  // The address says what is on the screen, also after a new look and after Back to an older one.
  const { history } = router.options
  const name = (): void => history.replace(router.currentRoute.value.fullPath, window.history.state as never)
  watch([look, theme, density], name, { flush: 'post' })
  router.afterEach((_to, _from, failure) => { if (!failure) name() })
  name()
}
