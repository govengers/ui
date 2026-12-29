// The entries of Today in the order the keys walk through them, each with the key that stands in the
// address (`?item=review:FW-209`), so that a reload, a link and Back show the same one.
import type { Issue } from '../model'
import type { Request } from '../rules/today'
import type { TodayRead } from '../server/reads'

export interface Item { key: string; section: 'request' | 'work' | 'blocked'; request?: Request; issue?: Issue }

export const itemsOf = ({ requests, work, blocked }: Pick<TodayRead, 'requests' | 'work' | 'blocked'>): Item[] => [
  ...requests.map((request): Item => ({ key: request.id, section: 'request', request })),
  ...work.map((issue): Item => ({ key: `work:${issue.id}`, section: 'work', issue })),
  ...blocked.map((issue): Item => ({ key: `blocked:${issue.id}`, section: 'blocked', issue })),
]

/** What it is about, as talk.ts keeps what was begun on it: the issue, or the one request its answer is meant for. */
export const aboutOf = ({ key, request, issue }: Item): string => issue?.id ?? (request!.kind === 'review' || request!.kind === 'report' ? request!.issue : key)

/**
 * What is shown once this one is gone. After a request the next request, else the one before, else the first of the rest.
 * After any other the same issue, where it stands in another list now, else its neighbour.
 */
export function after(before: readonly Item[], now: readonly Item[], key: string): string | undefined {
  const gone = before.find((item) => item.key === key)
  const issueOf = ({ issue, request }: Item): string | undefined => issue?.id ?? (request?.kind === 'dates' ? undefined : request?.issue)
  if (gone !== undefined && gone.section !== 'request') {
    const same = now.find((item) => issueOf(item) === issueOf(gone))
    if (same !== undefined) return same.key
  }
  const mine = before.filter(({ section }) => section === gone?.section)
  const at = mine.findIndex((item) => item.key === key)
  const near = [...mine.slice(at + 1), ...mine.slice(0, Math.max(0, at)).reverse()].find((item) => now.some((other) => other.key === item.key))
  return (near ?? now[0])?.key
}
