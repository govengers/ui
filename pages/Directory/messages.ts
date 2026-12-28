// Every string Directory shows (D21), mounted under customers.directory.
export const messages = {
  en: { customers: { directory: {
    title: 'Customers',
    filter: 'Status',
    all: 'All',
    status: { active: 'Active', onHold: 'On hold', churned: 'Churned' },
    search: 'Search by name or email',
    failed: 'The customers could not be loaded.',
    empty: 'No customer matches',
    emptyHint: 'Shorten the search or choose another status.',
  } } },
  de: { customers: { directory: {
    title: 'Kunden',
    filter: 'Status',
    all: 'Alle',
    status: { active: 'Aktiv', onHold: 'Pausiert', churned: 'Abgewandert' },
    search: 'Nach Name oder E-Mail suchen',
    failed: 'Die Kunden konnten nicht geladen werden.',
    empty: 'Kein Kunde passt',
    emptyHint: 'Kürze die Suche oder wähle einen anderen Status.',
  } } },
}
