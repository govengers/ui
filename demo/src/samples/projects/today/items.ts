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

/** What it is about, as talk.ts keeps what was begun on it: the issue, or the request that is about none. */
export const aboutOf = ({ request, issue }: Item): string => issue?.id ?? (request!.kind === 'dates' ? request!.id : request!.issue)

/** What is shown once this one is answered: the next request, else the one before, else the first of the rest. */
export function after(items: readonly Item[], key: string): string | undefined {
  const requests = items.filter(({ section }) => section === 'request')
  const at = requests.findIndex((item) => item.key === key)
  return (requests[at + 1] ?? requests[at - 1] ?? items.find(({ section }) => section !== 'request'))?.key
}
