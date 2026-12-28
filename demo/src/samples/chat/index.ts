// Loftbell, the team chat of a firm that builds showcases: the application as the samples' ground
// takes it. How it is put together: README.md in this folder.
import type { Sample } from '../sample'
import ChatShell from './ChatShell.vue'
import { messages } from './messages'
import { session } from './session'
import { state } from './state'
import { story } from './story'

const sample: Sample = {
  company: () => state.workspaces[state.workspace]!.name,
  navigation: (t) => [
    { name: 'catchUp', label: t('chat.nav.catchUp'), icon: 'inbox' },
    { name: 'channels', label: t('chat.nav.channels'), icon: 'hash' },
    { name: 'files', label: t('chat.nav.files'), icon: 'paperclip' },
  ],
  routes: [
    { path: '/', redirect: '/catch-up' },
    { path: '/catch-up', name: 'catchUp', component: () => import('./views/CatchUp.vue'), meta: { title: 'chat.nav.catchUp' } },
    { path: '/search', name: 'search', component: () => import('./views/Search.vue'), meta: { title: 'chat.results.title' } },
    { path: '/files', name: 'files', component: () => import('./views/Files.vue'), meta: { title: 'chat.nav.files' } },
    // The list of conversations (a screen of its own on a phone), one of them, and the thread that is open in it. One
    // address, so that the channel keeps its place while a thread comes and goes.
    { path: '/:kind(chats|c|d)/:id?/:beside(t)?/:thread?', component: () => import('./views/Conversation.vue') },
    { path: '/channels', name: 'channels', component: () => import('./views/Channels.vue'), meta: { title: 'chat.nav.channels' } },
    { path: '/settings/notifications', name: 'notifications', component: () => import('./views/Notifications.vue'), meta: { title: 'chat.notifications.title' } },
  ],
  messages,
  world: session,
  shell: ChatShell,
  story,
}
export default sample
