// Aktenried, the archive of a cold storage company. Data in model/, papers/ and seed/, rules in rules/,
// the server in world/, the drawn pages in sheets/, what several views share in parts/, one folder for
// each view. README.md says where a view finds what it needs.
import type { Sample } from '../sample'
import { company } from './model/people'
import { messages } from './messages'
import DocumentsShell from './shell/DocumentsShell.vue'
import { archive } from './world'

const sample: Sample = {
  company: company.name,
  // A view stands here once it is built: the six areas are Desk, Library, Search, Approvals, Retention, Sharing.
  navigation: (t) => [
    { name: 'desk', label: t('documents.shell.nav.desk'), icon: 'inbox' },
    { name: 'library', label: t('documents.shell.nav.library'), icon: 'folder' },
    { name: 'search', label: t('documents.shell.nav.search'), icon: 'search' },
    { name: 'approvals', label: t('documents.shell.nav.approvals'), icon: 'list-checks' },
    { name: 'retention', label: t('documents.shell.nav.retention'), icon: 'archive' },
    { name: 'sharing', label: t('documents.shell.nav.sharing'), icon: 'link' },
  ],
  routes: [
    { path: '/', redirect: { name: 'desk' } },
    { path: '/desk', name: 'desk', component: () => import('./desk/DeskView.vue'), meta: { title: 'documents.shell.nav.desk' } },
    { path: '/library/:folder?', name: 'library', component: () => import('./library/LibraryView.vue'), meta: { title: 'documents.shell.nav.library' } },
    { path: '/search', name: 'search', component: () => import('./search/SearchView.vue'), meta: { title: 'documents.shell.nav.search' } },
    { path: '/approvals', name: 'approvals', component: () => import('./approvals/ApprovalsView.vue'), meta: { title: 'documents.shell.nav.approvals' } },
    { path: '/documents/:id', name: 'document', component: () => import('./document/DocumentView.vue'), props: true },
    { path: '/documents/:id/compare', name: 'compare', component: () => import('./compare/CompareView.vue'), props: true },
    { path: '/retention', name: 'retention', component: () => import('./retention/RetentionView.vue'), meta: { title: 'documents.shell.nav.retention' } },
    { path: '/sharing', name: 'sharing', component: () => import('./sharing/SharingView.vue'), meta: { title: 'documents.shell.nav.sharing' } },
    // What somebody outside sees: no navigation, no names of ours before the link opens.
    { path: '/s/:token', name: 'share', component: () => import('./sharing/GuestPage.vue'), props: true, meta: { bare: true, title: 'documents.sharing.guest.page' } },
  ],
  messages,
  world: archive,
  shell: DocumentsShell,
}
export default sample
