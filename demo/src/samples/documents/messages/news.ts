// What the bell says. The server writes these to each person in their language (world/news.ts); the view
// never sees the pieces.
import type { NewsKind } from '../model/types'

type Texts = Record<NewsKind, { title: string; body?: string }>
export const news = {
  en: {
    approved: { title: '{by} approved {title}', body: '{said}' },
    opened: { title: '{by} opened {title}' },
    overdue: { title: '{title} is overdue', body: 'It waits for {person}.' },
    found: { title: 'New in “{search}”', body: '{title}' },
  } satisfies Texts as Texts,
  de: {
    approved: { title: '{by} hat {title} freigegeben', body: '{said}' },
    opened: { title: '{by} hat {title} geöffnet' },
    overdue: { title: '{title} ist überfällig', body: 'Wartet auf {person}.' },
    found: { title: 'Neu in „{search}“', body: '{title}' },
  } satisfies Texts as Texts,
}
