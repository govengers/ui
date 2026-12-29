// The release notes as the page shows them: an address for every release and every change, only what the
// running build has, and what is left of it by a search and a choice of audience. No Vue.
import { changeGroups, compareVersions, plainVersion, type ChangeGroup, type ChangeLead, type ReleaseLine } from '../../ui/releases'
import { fold } from '../../ui/listbox'

export interface Change {
  /** Its address on the page: `v2-4-1-3`, the third change of 2.4.1 in the order of `changeGroups`, the same in every language. */
  id: string
  text: string
  /** Whom it is for; nobody named: everybody. */
  audience: string | undefined
  lead: ChangeLead | undefined
}
export interface NotedRelease {
  id: string
  version: string
  date: string
  groups: { group: ChangeGroup; changes: Change[] }[]
}
export interface NotedLine {
  id: string
  line: string
  title: string
  intro: string
  releases: NotedRelease[]
}

export const anchorOf = (version: string): string => `v${version.replaceAll('.', '-')}`
/** Security first: it is what must not be missed. */
const order: readonly ChangeGroup[] = ['Security', ...changeGroups.filter((group) => group !== 'Security')]

/** Every line up to the running build, newest first; what was written ahead of it is not there yet. */
export function noted(lines: readonly ReleaseLine[], running?: string | undefined): NotedLine[] {
  const version = plainVersion(running)
  return lines.map(({ line, title, intro, releases }) => ({
    id: anchorOf(line), line, title, intro,
    releases: releases.filter((release) => version === undefined || compareVersions(release.version, version) <= 0).map((release) => {
      const id = anchorOf(release.version)
      let nth = 0
      const groups = release.groups.map(({ group, items, audiences, leads }) => ({ group, changes: items.map((text): Change => ({ id: `${id}-${++nth}`, text, audience: audiences?.[text], lead: leads?.[text] })) }))
      return { id, version: release.version, date: release.date, groups: groups.sort((left, right) => order.indexOf(left.group) - order.indexOf(right.group)) }
    }),
  })).filter(({ releases }) => releases.length > 0)
}

export const changesOf = (lines: readonly NotedLine[]): Change[] => lines.flatMap(({ releases }) => releases.flatMap(({ groups }) => groups.flatMap(({ changes }) => changes)))

/** What stands for these people in an address: the oldest change that is for them. It has one number in every language and in every later build; their name has not. */
export const audienceKey = (lines: readonly NotedLine[], name: string): string | undefined => changesOf(lines).filter(({ audience }) => audience === name).at(-1)?.id
/** Whom an address means, by such a change or by their name. */
export const audienceOf = (lines: readonly NotedLine[], key: string | undefined): string | undefined => changesOf(lines).find(({ id, audience }) => audience !== undefined && (id === key || audience === key))?.audience

/** Everybody who is named somewhere, in the order of the alphabet. */
export const audiencesOf = (lines: readonly NotedLine[]): string[] => [...new Set(changesOf(lines).flatMap(({ audience }) => audience ?? []))].sort((left, right) => left.localeCompare(right))

/**
 * What holds every typed word, in itself, its version, the name of its line or the heading over it (`nameOf`), and is
 * for `audience`, when there is one. What is said under the name of a line is about all of it: it counts where no change does.
 */
export function found(lines: readonly NotedLine[], query: string, audience?: string | undefined, nameOf: (group: ChangeGroup) => string = (group) => group): NotedLine[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0 && !audience) return [...lines]
  const within = (line: NotedLine, about = ''): NotedLine => ({
    ...line,
    releases: line.releases.map((release) => ({
      ...release,
      groups: release.groups.map(({ group, changes }) => ({
        group,
        changes: changes.filter((change) => {
          const said = fold([change.text, change.audience, change.lead?.label, release.version, line.title, about, nameOf(group)].join(' '))
          return (!audience || change.audience === audience) && words.every((word) => said.includes(word))
        }),
      })).filter(({ changes }) => changes.length > 0),
    })).filter(({ groups }) => groups.length > 0),
  })
  const some = ({ releases }: NotedLine): boolean => releases.length > 0
  return lines.map((line) => [within(line), within(line, line.intro)].find(some)).filter((line) => line !== undefined)
}
