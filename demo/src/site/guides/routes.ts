// The guides of the site: choosing a look, the tokens, the patterns, and how to hand it to an agent.
import type { RouteRecordRaw } from 'vue-router'
import { nameOf } from './words'

export const guides: RouteRecordRaw[] = [
  { path: '/looks', component: () => import('./Looks.vue'), meta: { title: 'Looks' } },
  { path: '/looks/:look', component: () => import('./LookPage.vue'), props: true, meta: { title: (to: { params: Record<string, unknown> }) => `${nameOf(String(to.params['look']))}, a look` } },
]
