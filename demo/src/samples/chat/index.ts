// Loftbell, the team chat of a firm that builds showcases: the application as the samples' ground
// takes it. How it is put together: README.md in this folder.
import type { Sample } from '../sample'
import ChatShell from './ChatShell.vue'
import { messages } from './messages'
import { session } from './session'
import { state } from './state'

const sample: Sample = {
  company: () => state.workspaces[state.workspace]!.name,
  navigation: (t) => [{ name: 'catchUp', label: t('chat.nav.catchUp'), icon: 'inbox' }],
  routes: [
    { path: '/', redirect: '/catch-up' },
    { path: '/catch-up', name: 'catchUp', component: () => import('./views/CatchUp.vue'), meta: { title: 'chat.nav.catchUp' } },
    { path: '/chats', name: 'chats', component: () => import('./views/Chats.vue'), meta: { title: 'chat.nav.chats' } },
  ],
  messages,
  world: session,
  shell: ChatShell,
}
export default sample
