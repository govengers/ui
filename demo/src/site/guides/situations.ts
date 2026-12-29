// The guides by what somebody comes for, the pages first, each with the thing it ends in.
import type { Showing } from '../../samples/sample'

export interface Step { slug: string; /** A view of the application, or an example of a piece. */ path?: string; show?: Showing; piece?: string; /** Rows that come and go. */ moves?: true; /** In a look the page does not wear. */ other?: true }

export const situations: readonly { title: string; guides: readonly Step[] }[] = [
  { title: 'Build a page', guides: [{ slug: 'building-a-list-page', path: '/customers?recipe=ListPage' }, { slug: 'building-a-form', piece: 'ui/blocks/DetailForm' }, { slug: 'building-a-settings-page', path: '/settings' }] },
  { title: 'Begin', guides: [{ slug: 'choosing-a-look', path: '/', other: true }, { slug: 'adding-to-an-app-that-exists', piece: 'ui/Table' }, { slug: 'updating-older-copies', piece: 'ui/NumberField' }, { slug: 'working-without-a-backend', path: '/orders' }, { slug: 'login-and-session', path: '/login' }] },
  { title: 'Show data and changes', guides: [{ slug: 'showing-figures', path: '/' }, { slug: 'showing-live-data', path: '/customers', show: 'offline' }, { slug: 'showing-a-change', moves: true }] },
  { title: 'Add files, feedback or an agent', guides: [{ slug: 'file-uploads-and-jobs', piece: 'ui/blocks/FileUpload' }, { slug: 'feedback-from-users', piece: 'ui/blocks/FeedbackCapture' }, { slug: 'adding-the-in-app-agent', piece: 'ui/blocks/AgentDock' }] },
]
/** One after the other, for the way on at the end of a guide. */
export const order = situations.flatMap(({ guides }) => guides.map(({ slug }) => slug))
