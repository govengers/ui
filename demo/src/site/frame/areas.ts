// The areas of the site, in the bar and in the menu on phones. `below`: the pages that belong to one.
export interface Area { to: string; label: string; below: RegExp }

export const areas: readonly Area[] = [
  { to: '/apps', label: 'Apps', below: /^\/apps/ },
  { to: '/looks', label: 'Looks', below: /^\/(looks|foundations)/ },
  { to: '/components', label: 'Components', below: /^\/(components|ui|pages)(\/|$)/ },
  { to: '/patterns', label: 'Patterns', below: /^\/patterns/ },
  { to: '/agents', label: 'For agents', below: /^\/agents/ },
]
