// The pages of the pieces: the gallery and one page for each.
import type { RouteRecordRaw } from 'vue-router'
import { pieces as all } from 'virtual:catalog'
import { needLive } from '../live'

/**
 * The pages of one folder. The folder stands in the path and is no part the router reads: `ui/blocks` as
 * a parameter is written `ui%2Fblocks` by every link that names only a query or a part of the page.
 */
const pagesOf = (group: 'ui' | 'ui/blocks' | 'pages'): RouteRecordRaw => ({
  path: `/${group}/:name`, component: () => import('./PiecePage.vue'), props: ({ params }) => ({ group, name: String(params['name']) }),
  meta: { title: ({ params }) => String(params['name']), content: async ({ params }) => (await import('virtual:previews')).pages[`${group}/${String(params['name'])}`]?.() },
  // A name nobody has shows the page that helps to find the right one, under the address that was asked for.
  beforeEnter: async (to) => {
    const path = to.path.replace(/\/$/, '')
    const known = all.some((piece) => piece.to === path)
    if (known && path !== to.path) return { path, query: to.query, hash: to.hash, replace: true }
    // The parts as the router read them: those of the address would be written in signs once more.
    if (!known) return { name: 'missing', params: { rest: [...group.split('/'), String(to.params['name'])] }, query: to.query, hash: to.hash }
    await needLive()
    return true
  },
})

export const pieces: RouteRecordRaw[] = [
  { path: '/components', component: () => import('./GalleryPage.vue'), beforeEnter: needLive, meta: { title: 'Components' } },
  pagesOf('ui/blocks'), pagesOf('ui'), pagesOf('pages'),
]
