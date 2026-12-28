// The guides of the site: choosing a look, the tokens, the patterns, and how to hand it to an agent.
import type { RouteRecordRaw } from 'vue-router'
import { titleOf } from '../appearance'

export const guides: RouteRecordRaw[] = [
  { path: '/looks', component: () => import('./Looks.vue'), meta: { title: 'Looks' } },
  { path: '/looks/:look', component: () => import('./LookPage.vue'), props: true, meta: { title: (route) => `${titleOf(String(route.params['look']))}, a look` } },
  { path: '/foundations', component: () => import('./Foundations.vue'), meta: { title: 'Foundations' } },
]
