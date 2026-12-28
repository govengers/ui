// The areas of the site, in the bar and in the menu on phones. `below`: the pages that belong to one.
export interface Area { to: string; label: string; line: string; below: RegExp }

export const areas: readonly Area[] = [
  { to: '/apps', label: 'Apps', line: 'Whole applications to use, each with a job to do and data of its own.', below: /^\/apps(\/|$)/ },
  { to: '/looks', label: 'Looks', line: 'The same screens in every look, and one made from your own colour.', below: /^\/(looks|foundations)(\/|$)/ },
  { to: '/components', label: 'Components', line: 'Every piece as a running picture, by what it is for.', below: /^\/(components|ui|pages)(\/|$)/ },
  { to: '/patterns', label: 'Patterns', line: 'What goes where when a page needs several pieces, and why.', below: /^\/patterns(\/|$)/ },
  { to: '/agents', label: 'For agents', line: 'One text for your coding agent, and what it does with it.', below: /^\/agents(\/|$)/ },
]

/** The tokens behind the looks: a page of its own, reached from the foot, the looks and the search. */
export const foundations = { to: '/foundations', label: 'Foundations', line: 'Colours, letters, corners and motion: the tokens behind every look.' }

export const areaLine = (to: string): string | undefined => [...areas, foundations].find((area) => area.to === to)?.line
