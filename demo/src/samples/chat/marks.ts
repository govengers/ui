// State to sign: which icon a thing has, wherever it stands. The words are in messages.ts (chat.list.*). Nothing here is told by colour alone.
import type { IconName } from '../../../../ui/Icon/icons'
import type { Conversation, FileKind, Mark } from './types'

/** The eight reactions, by the names ReactionBar gives them: icon and word are its own. */
export const marks: readonly Mark[] = ['agree', 'onIt', 'done', 'looking', 'thanks', 'question', 'wellDone', 'no']

export const placeIcon = (conversation: Conversation): IconName => (conversation.kind === 'direct' ? 'users' : conversation.archivedAt !== undefined ? 'archive' : conversation.private ? 'lock' : 'hash')
export const listIcons = { draft: 'pencil', talking: 'headphones', muted: 'bell-off' } as const satisfies Record<string, IconName>

export const fileIcons = { image: 'image', drawing: 'route', document: 'file-text' } as const satisfies Record<FileKind, IconName>
