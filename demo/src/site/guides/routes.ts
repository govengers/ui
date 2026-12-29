// The guides of the site: choosing a look, the tokens, the patterns, and how to hand it to an agent.
import type { RouteRecordRaw } from 'vue-router'
import { guides as titles, pages } from 'virtual:patterns'
import { looks, titleOf } from '../appearance'

export const guides: RouteRecordRaw[] = [
  { path: '/looks', component: () => import('./Looks.vue'), meta: { title: 'Looks' } },
  { path: '/looks/:look', component: () => import('./LookPage.vue'), props: true, meta: { title: (route) => (looks.some(({ preset }) => preset === route.params['look']) ? `${titleOf(String(route.params['look']))}, a look` : 'No such look') } },
  { path: '/foundations', component: () => import('./Foundations.vue'), meta: { title: 'Foundations' } },
  { path: '/patterns', component: () => import('./Patterns.vue'), meta: { title: 'Patterns' } },
  { path: '/patterns/:slug', component: () => import('./PatternPage.vue'), props: true, meta: { title: (route) => titles.find(({ slug }) => slug === route.params['slug'])?.title ?? 'No such guide', content: (route) => pages[String(route.params['slug'])]?.() } },
  { path: '/agents', component: () => import('./Agents.vue'), meta: { title: 'For coding agents' } },
]
