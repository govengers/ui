// State to sign: which icon a thing has, wherever it stands. The words are in messages.ts (chat.marks.*,
// chat.list.*, chat.decision.*). Nothing here is told by colour alone.
import type { IconName } from '../../../../ui/Icon/icons'
import type { Conversation, DecisionStatus, FileKind, Mark } from './types'

/** The eight reactions, in the order they are offered. */
export const markIcons = {
  agree: 'thumbs-up', onIt: 'hand', done: 'check', looking: 'eye', thanks: 'heart', question: 'circle-question-mark', wellDone: 'party-popper', no: 'thumbs-down',
} as const satisfies Record<Mark, IconName>
export const marks = Object.keys(markIcons) as Mark[]

export const placeIcon = (conversation: Conversation): IconName => (conversation.kind === 'direct' ? 'users' : conversation.archivedAt !== undefined ? 'archive' : conversation.private ? 'lock' : 'hash')
export const listIcons = { draft: 'pencil', talking: 'headphones', muted: 'bell-off' } as const satisfies Record<string, IconName>

export const decisionSigns = {
  open: { icon: 'clock', tone: undefined }, approved: { icon: 'check', tone: 'success' }, declined: { icon: 'x', tone: 'danger' },
} as const satisfies Record<DecisionStatus, { icon: IconName; tone: 'success' | 'danger' | undefined }>

export const fileIcons = { image: 'image', drawing: 'route', document: 'file-text' } as const satisfies Record<FileKind, IconName>
