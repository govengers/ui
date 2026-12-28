// The bell: what is told to the person who is signed in, and how it reads in their language. A row holds
// what happened and to what; the sentence is made when it is read.
import { news } from '../messages/news'
import type { Notification } from '../model/types'
import type { Context } from './shown'

export interface ShownNotification extends Notification {
  title: string
  body: string | null
}

export const tell = (context: Context, given: Pick<Notification, 'by' | 'what' | 'about' | 'route'>): void =>
  void context.insert('notifications', { id: context.id(), ...given, createdAt: context.now(), readAt: null })

export function showNotification({ tables, user }: Context): (row: Notification) => ShownNotification {
  const texts = news[tables.people.find(({ id }) => id === user)?.language ?? 'en']
  return (row) => {
    const named: Record<string, string> = { by: row.by?.name ?? '', ...row.about }
    const fill = (text: string): string => text.replace(/\{(\w+)\}/g, (_, name: string) => named[name] ?? '')
    const { title, body = '' } = texts[row.what]
    return { ...row, title: fill(title), body: fill(body) || null }
  }
}
