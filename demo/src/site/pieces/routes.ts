// The pages of the pieces: the gallery and one page for each.
import type { RouteRecordRaw } from 'vue-router'
import { pieces as all } from 'virtual:catalog'
import { needLive } from '../live'

export const pieces: RouteRecordRaw[] = [
  { path: '/components', component: () => import('./GalleryPage.vue'), beforeEnter: needLive, meta: { title: 'Components' } },
  {
    path: '/:group(ui|ui/blocks|pages)/:name', component: () => import('../../DemoPage.vue'), props: true, meta: { title: (route) => String(route.params['name']) },
    // A name nobody has shows the page that helps to find the right one, under the address that was asked for.
    beforeEnter: async (to) => {
      if (!all.some((piece) => piece.to === to.path)) return { name: 'missing', params: { rest: to.path.slice(1).split('/') }, query: to.query, hash: to.hash }
      await needLive()
      return true
    },
  },
]
