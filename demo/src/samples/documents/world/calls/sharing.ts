// Links for people outside, and the searches somebody wants to keep.
import { anything, count, flag, nonEmpty, nullable, oneOf, optional, text } from '../../../../fake/rules'
import type { SearchClause } from '../../model/types'
import { mayOpen } from '../../model/folders'
import { sheetsOf } from '../../papers'
import type { ShownNotification } from '../news'
import { refuse } from '../refuse'
import { contentOf, today, type Context, type SharedContent } from '../shown'
import { aDay, call, ids } from './shared'

const letters = 'abcdefghjkmnpqrstuvwxyz23456789'
const token = (context: Context): string => Array.from({ length: 14 }, () => letters[Math.floor(context.random() * letters.length)]).join('')

/** Somebody outside sees what is behind the link, and it is counted. */
export function visit(context: Context, id: string): SharedContent {
  const content = contentOf(context, id)
  const pages = content.documents.reduce((sum, { paper }) => sum + (paper === null ? 1 : sheetsOf(paper).length), 0)
  context.update('shares', id, { visits: [...context.get('shares', id).visits, { at: context.now(), pages }] })
  return content
}

export const sharingCalls = {
  createShareLink: call({
    body: { documents: ids, /** Of one document an older one; without it they see the current one. */ version: optional(count), title: optional(nonEmpty), forWhom: nonEmpty, ends: nullable(aDay), password: optional(nullable(nonEmpty)), download: optional(flag), note: optional(text) },
    run(context, _: Record<never, string>, { documents, version: wanted, title, forWhom, ends, password = null, download = true, note = '' }) {
      // Without an end only the management may share.
      if (ends === null) refuse('noEnd', {})
      if (ends! < today(context)) refuse('endsPast', {})
      const rows = documents.map((id) => context.get('documents', id))
      for (const { folder } of rows) if (!mayOpen(context.tables.folders, folder, context.user)) refuse('locked', { folder: context.get('folders', folder!).name })
      const [only] = rows
      if (wanted !== undefined && rows.length === 1) context.get('versions', `${only!.id}/${wanted}`)
      return context.insert('shares', { id: context.id(), token: token(context), title: title ?? rows[0]!.title, documents: rows.map(({ id, version }) => ({ id, version: rows.length === 1 ? wanted ?? version : version })), forWhom: forWhom.trim(), by: context.user, at: context.now(), ends: ends!, password, download, note, revokedAt: null, visits: [] })
    },
  }),
  extendShareLink: call({
    body: { ends: aDay },
    run(context, { id }: { id: string }, { ends }) {
      const share = context.get('shares', id)
      if (share.revokedAt !== null) refuse('shareEnded', { title: share.title })
      if (ends < today(context)) refuse('endsPast', {})
      return context.update('shares', id, { ends })!
    },
  }),
  /** At once; undo gives the same address back. */
  revokeShareLink: call({ run: (context, { id }: { id: string }) => context.update('shares', context.get('shares', id).id, { revokedAt: context.now() })! }),
  /** They see the version of today from now on. */
  shareCurrentVersion: call({
    run: (context, { id }: { id: string }) => context.update('shares', id, { documents: context.get('shares', id).documents.map((shared) => ({ ...shared, version: context.get('documents', shared.id).version })) })!,
  }),
  /** Somebody outside opens the link (the recipient page): counted, and nothing about it is told before the password is right. */
  openShare: call({
    body: { password: optional(nullable(text)) },
    run(context, { id }: { id: string }, { password = null }): { open: boolean; content: SharedContent | null } {
      const share = context.tables.shares.find((each) => each.token === id) ?? context.get('shares', id)
      if (share.revokedAt !== null || share.ends < today(context)) refuse('shareEnded', { title: '' })
      const right = share.password === null || share.password === password
      if (!right) return { open: false, content: null }
      return { open: true, content: visit(context, share.id) }
    },
  }),
}
export const searchCalls = {
  saveSearch: call({
    body: { name: nonEmpty, query: text, where: optional(anything<SearchClause[]>()), notify: optional(flag) },
    run: (context, _: Record<never, string>, { name, query, where = [], notify = false }) => context.insert('searches', { id: context.id(), name: name.trim(), query, where, notify }),
  }),
  updateSearch: call({ body: { name: optional(nonEmpty), notify: optional(flag) }, run: (context, { id }: { id: string }, body) => context.update('searches', context.get('searches', id).id, body as { name?: string })! }),
  deleteSearch: call({ removes: 'searches', run: (context, { id }: { id: string }) => void context.remove('searches', id) }),
}
function mark(context: Context, id: string, readAt: string | null): ShownNotification {
  context.update('notifications', id, { readAt })
  return context.shown('notifications', id)
}
export const inboxCalls = {
  /** From now on the archive writes to them in this language. */
  saveLanguage: call({ body: { language: oneOf(['en', 'de']) }, run: (context, _: Record<never, string>, { language }) => void context.update('people', context.user, { language }) }),
  markNotificationRead: call({ upserts: 'notifications', run: (context, { id }: { id: string }) => mark(context, id, context.now()) }),
  markNotificationUnread: call({ upserts: 'notifications', run: (context, { id }: { id: string }) => mark(context, id, null) }),
  markAllNotificationsRead: call({
    run(context) {
      for (const { id } of context.tables.notifications.filter(({ readAt }) => readAt === null)) context.update('notifications', id, { readAt: context.now() })
    },
  }),
}
