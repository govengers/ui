// Every address of the site. A part keeps its own list beside its pages; the areas in the bar
// (frame/areas.ts) show only what has a route. `meta.title` names the document: a text, or a
// function of the route.
import type { RouteRecordRaw } from 'vue-router'
import { overview } from '../samples'
import { guides } from './guides/routes'
import { pieces } from './pieces/routes'

export const routes: RouteRecordRaw[] = [
  { path: '/', component: () => import('./home/HomePage.vue') },
  { path: '/apps', component: () => import('./apps/AppsPage.vue'), meta: { title: 'Applications' } },
  ...guides,
  ...pieces,
  // The applications are documents of their own (main.ts); without a name it is the list of all of them.
  { path: '/app', redirect: `/${overview}` },
  { path: '/app/:rest(.+)', component: { render: () => null }, beforeEnter: (to) => { location.assign(`${import.meta.env.BASE_URL}${to.fullPath.slice(1)}`); return false } },
  { path: '/:rest(.*)*', name: 'missing', component: () => import('./frame/MissingPage.vue'), meta: { title: 'No page here' } },
]

declare module 'vue-router' {
  interface RouteMeta {
    /** Of the document, before " - govengers/ui". */
    title?: string | ((route: import('vue-router').RouteLocationNormalized) => string)
  }
}

