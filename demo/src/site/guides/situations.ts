// The guides in the order somebody meets them, each with the thing it ends in.
import type { Showing } from '../../samples/sample'

export interface Step { slug: string; /** A view of the application, or an example of a piece. */ path?: string; show?: Showing; piece?: string }

export const situations: readonly { title: string; guides: readonly Step[] }[] = [
  { title: 'Begin', guides: [{ slug: 'choosing-a-look', path: '/' }, { slug: 'adding-to-an-app-that-exists', piece: 'ui/Table' }, { slug: 'working-without-a-backend', path: '/orders' }, { slug: 'login-and-session', path: '/login' }] },
  { title: 'Build a page', guides: [{ slug: 'building-a-list-page', path: '/customers' }, { slug: 'building-a-form', path: '/customers/cus-001' }, { slug: 'building-a-settings-page', path: '/settings' }] },
  { title: 'Show what happens', guides: [{ slug: 'showing-figures', path: '/' }, { slug: 'showing-live-data', path: '/customers', show: 'offline' }, { slug: 'showing-a-change', piece: 'ui/blocks/Stepper' }, { slug: 'file-uploads-and-jobs', piece: 'ui/blocks/FileUpload' }, { slug: 'adding-the-in-app-agent', piece: 'ui/blocks/AgentDock' }] },
]
/** One after the other, for the way on at the end of a guide. */
export const order = situations.flatMap(({ guides }) => guides.map(({ slug }) => slug))
