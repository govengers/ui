// The server beside the books. The books live in state/, in the browser; what a person has read of the
// news is kept here, because the inbox asks a server for it like in every application.
import type { NotificationLike } from '../../../../ui/blocks/NotificationInbox/inbox'
import type { FakeEngine } from '../../fake/engine'
import { worldOf } from '../../fake/world'
import type { Notice } from './state/notices'

export interface NoticeRow extends NotificationLike { kind: Notice['kind']; waits: boolean; by: string | null; due: string | null }
interface Tables { notices: NoticeRow[] }
type Shown = Record<never, never>

const { define, read, call } = worldOf<Tables, Shown>()
interface Id { id: string }

export const world = define({
  name: 'strazze',
  seed: () => ({ notices: [] }),
  tables: { notices: { fields: { title: { type: 'string', search: true }, createdAt: 'time', readAt: 'time' }, sort: ['-createdAt'] } },
  reads: {
    noticeCount: read(({ tables }) => ({ unread: tables.notices.filter(({ readAt }) => readAt === null).length, needsYou: tables.notices.filter(({ waits }) => waits).length })),
  },
  calls: {
    markNoticeRead: call({ upserts: 'notices', run: (context, { id }: Id) => context.update('notices', id, { readAt: context.get('notices', id).readAt ?? context.now() }) ?? context.get('notices', id) }),
    markNoticeUnread: call({ upserts: 'notices', run: (context, { id }: Id) => context.update('notices', id, { readAt: null }) ?? context.get('notices', id) }),
    markAllNoticesRead: call({
      run(context) {
        for (const { id } of context.tables.notices.filter(({ readAt }) => readAt === null)) context.update('notices', id, { readAt: context.now() })
      },
    }),
  },
})
export const { live, calls } = world

/** Brings the rows to what the books say now. What was settled is read, whoever settled it; what is gone was taken back. */
export function bring(engine: FakeEngine<Tables, Shown>, now: readonly Omit<NoticeRow, 'readAt'>[]): void {
  const { tables, insert, update, remove } = engine.context
  const before = new Map(tables.notices.map((row) => [row.id, row]))
  engine.step(() => {
    for (const id of before.keys()) if (!now.some((notice) => notice.id === id)) remove('notices', id)
    for (const notice of now) {
      const row = before.get(notice.id)
      if (row === undefined) insert('notices', { ...notice, readAt: null })
      else if (Object.entries(notice).some(([key, value]) => row[key as keyof typeof notice] !== value)) update('notices', notice.id, { ...notice, ...(row.waits && !notice.waits && row.readAt === null ? { readAt: engine.context.now() } : {}) })
    }
  })
}
