// The search over every word on every page, and the searches somebody keeps.
export const search = {
  en: {
    title: 'Search', field: 'Words, or “a phrase”', documents: 'no document | {n} document | {n} documents', passages: 'no passage | {n} passage | {n} passages', found: '{documents}, {passages}',
    order: 'Order', best: 'Best match', newest: 'Newest first', onPage: 'Page {n}', inVersion: '{version}, page {page}', inForce: 'Version {n} is in force', inName: 'The words are in its name', inHead: 'The words are in its name and sender', next: 'Next on {day}', until: 'Until {day}', more: '{n} more passage | {n} more passages', moreDocuments: 'Show {n} more document | Show {n} more documents',
    results: 'What was found', page: 'The page', open: 'Open', nothingOpen: 'Choose a passage to see its page.',
    facet: { type: 'Type', state: 'State', from: 'From', within: 'Folder', tags: 'Tag', gross: 'Amount', endsOn: 'Contract term', nextInspection: 'Next inspection', date: 'Date' },
    saved: 'Saved searches', savedNone: 'A search you need again can be saved: type it, then "Save search".', last: 'Your last searches', opened: 'Opened last', tell: 'Tell me about new ones', tellOf: 'Tell me about new ones in {name}', remove: 'Delete', actions: 'Actions for {name}', rename: 'Rename',
    save: 'Save search', saveTitle: 'Save this search', name: 'Name', keep: 'Save', cancel: 'Cancel', tellHint: 'The bell says so when a document that is uploaded or filed fits.',
    savedAs: 'Search {name} saved', deleted: 'Search {name} deleted', telling: 'You hear of new documents in {name}', silent: 'New documents in {name} come without a word', renamed: '{name} is called {to} now',
    none: 'Nothing found for {words}', noneFilters: 'Nothing fits the filters', where: 'Looked through {documents}, in all folders you can open.', whereNone: 'There is no document here yet.', unquoted: 'Search without quotation marks ({n})', unfiltered: 'Clear filters ({n})', alone: 'Only “{word}” ({n})', over: 'Clear the search',
    failed: 'The search did not answer. {reason}', silence: 'The search did not answer',
    keys: { group: 'Search', open: 'Open the search page', field: 'Go to the search field' },
  },
  de: {
    title: 'Suche', field: 'Wörter, oder „ein Satzteil“', documents: 'kein Dokument | {n} Dokument | {n} Dokumente', passages: 'keine Stelle | {n} Stelle | {n} Stellen', found: '{documents}, {passages}',
    order: 'Reihenfolge', best: 'Beste Treffer', newest: 'Neueste zuerst', onPage: 'Seite {n}', inVersion: '{version}, Seite {page}', inForce: 'Es gilt Version {n}', inName: 'Die Wörter stehen im Namen', inHead: 'Die Wörter stehen im Namen und im Absender', next: 'Wieder am {day}', until: 'Bis {day}', more: '{n} weitere Stelle | {n} weitere Stellen', moreDocuments: '{n} weiteres Dokument zeigen | {n} weitere Dokumente zeigen',
    results: 'Gefunden', page: 'Die Seite', open: 'Öffnen', nothingOpen: 'Wähl eine Stelle, dann steht hier ihre Seite.',
    facet: { type: 'Art', state: 'Status', from: 'Von', within: 'Ordner', tags: 'Schlagwort', gross: 'Betrag', endsOn: 'Laufzeit', nextInspection: 'Nächste Prüfung', date: 'Datum' },
    saved: 'Gespeicherte Suchen', savedNone: 'Eine Suche, die du wieder brauchst, lässt sich speichern: eingeben, dann „Suche speichern“.', last: 'Deine letzten Suchen', opened: 'Zuletzt geöffnet', tell: 'Neue melden', tellOf: 'Neue in {name} melden', remove: 'Löschen', actions: 'Aktionen für {name}', rename: 'Umbenennen',
    save: 'Suche speichern', saveTitle: 'Diese Suche speichern', name: 'Name', keep: 'Speichern', cancel: 'Abbrechen', tellHint: 'Die Glocke meldet es, wenn ein hochgeladenes oder abgelegtes Dokument passt.',
    savedAs: 'Suche {name} gespeichert', deleted: 'Suche {name} gelöscht', telling: 'Neue Dokumente in {name} werden gemeldet', silent: 'Neue Dokumente in {name} werden nicht mehr gemeldet', renamed: '{name} heißt jetzt {to}',
    none: 'Nichts gefunden zu {words}', noneFilters: 'Nichts passt zu den Filtern', where: 'Durchsucht: {documents}, in allen Ordnern, die du öffnen kannst.', whereNone: 'Hier liegt noch kein Dokument.', unquoted: 'Ohne Anführungszeichen suchen ({n})', unfiltered: 'Filter aufheben ({n})', alone: 'Nur „{word}“ ({n})', over: 'Suche leeren',
    failed: 'Die Suche hat nicht geantwortet. {reason}', silence: 'Die Suche hat nicht geantwortet',
    keys: { group: 'Suche', open: 'Zur Suche mit Filtern', field: 'Ins Suchfeld' },
  },
}
