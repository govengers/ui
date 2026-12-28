// The pages of the pieces: the gallery and one page for each.
import type { RouteRecordRaw } from 'vue-router'
import { pieces as all } from 'virtual:catalog'
import { needLive } from '../live'

export const pieces: RouteRecordRaw[] = [
  { path: '/components', component: () => import('./GalleryPage.vue'), beforeEnter: needLive, meta: { title: 'Components' } },
  {
    path: '/:group(ui|ui/blocks|pages)/:name', component: () => import('./PiecePage.vue'), props: true, meta: { title: (route) => String(route.params['name']), content: async (route) => (await import('virtual:previews')).pages[`${String(route.params['group'])}/${String(route.params['name'])}`]?.() },
    // A name nobody has shows the page that helps to find the right one, under the address that was asked for.
    beforeEnter: async (to) => {
      const path = to.path.replace(/\/$/, '')
      const known = all.some((piece) => piece.to === path)
      if (known && path !== to.path) return { path, query: to.query, hash: to.hash, replace: true }
      // The parts as the router read them: those of the address would be written in signs once more.
      if (!known) return { name: 'missing', params: { rest: [...String(to.params['group']).split('/'), String(to.params['name'])] }, query: to.query, hash: to.hash }
      await needLive()
      return true
    },
  },
]
