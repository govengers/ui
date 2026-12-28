// The search over every word on every page, and the searches somebody keeps.
export const search = {
  en: {
    title: 'Search', field: 'Words, or a phrase in quotation marks', documents: 'no document | {n} document | {n} documents', passages: 'no passage | {n} passage | {n} passages', found: '{documents}, {passages}',
    order: 'Order', best: 'Best match', newest: 'Newest first', onPage: 'Page {n}', inName: 'The words are in its name', next: 'Next on {day}', until: 'Until {day}', more: '{n} more passage | {n} more passages', moreDocuments: 'Show {n} more document | Show {n} more documents',
    results: 'What was found', page: 'The page', open: 'Open', nothingOpen: 'Choose a passage to see its page.',
    facet: { type: 'Type', state: 'State', from: 'From', within: 'Folder', tags: 'Tag', gross: 'Amount', endsOn: 'Contract term', nextInspection: 'Next inspection', date: 'Date' },
    saved: 'Saved searches', savedNone: 'A search you need again can be saved: type it, then "Save search".', last: 'Your last searches', opened: 'Opened last', tell: 'Tell me about new ones', remove: 'Delete', actions: 'Actions for {name}', rename: 'Rename',
    save: 'Save search', saveTitle: 'Save this search', name: 'Name', keep: 'Save', cancel: 'Cancel', tellHint: 'The bell says so when a document that is uploaded or filed fits.',
    savedAs: 'Search {name} saved', deleted: 'Search {name} deleted', telling: 'You hear of new documents in {name}', silent: 'New documents in {name} come without a word', renamed: '{name} is called {to} now',
    none: 'Nothing found for {words}', noneFilters: 'Nothing fits the filters', where: 'Looked through {documents}, in all folders you can open.', whereNone: 'There is no document here yet.', unquoted: 'Search without quotation marks ({n})', unfiltered: 'Clear filters ({n})', alone: 'Only “{word}” ({n})',
    failed: 'The search did not answer. {reason}', silence: 'The search did not answer', stale: 'What stands here is from the search before.',
    keys: { group: 'Search', field: 'Search all documents', back: 'Back to the search field', results: 'Into the results', open: 'Open the document' },
  },
  de: {
    title: 'Suche', field: 'Wörter, oder ein Satzteil in Anführungszeichen', documents: 'kein Dokument | {n} Dokument | {n} Dokumente', passages: 'keine Stelle | {n} Stelle | {n} Stellen', found: '{documents}, {passages}',
    order: 'Reihenfolge', best: 'Beste Treffer', newest: 'Neueste zuerst', onPage: 'Seite {n}', inName: 'Die Wörter stehen im Namen', next: 'Wieder am {day}', until: 'Bis {day}', more: '{n} weitere Stelle | {n} weitere Stellen', moreDocuments: '{n} weiteres Dokument zeigen | {n} weitere Dokumente zeigen',
    results: 'Gefunden', page: 'Die Seite', open: 'Öffnen', nothingOpen: 'Wählen Sie eine Stelle, dann steht hier ihre Seite.',
    facet: { type: 'Art', state: 'Stand', from: 'Von', within: 'Ordner', tags: 'Schlagwort', gross: 'Betrag', endsOn: 'Laufzeit', nextInspection: 'Nächste Prüfung', date: 'Datum' },
    saved: 'Gespeicherte Suchen', savedNone: 'Eine Suche, die Sie wieder brauchen, lässt sich speichern: eingeben, dann „Suche speichern“.', last: 'Ihre letzten Suchen', opened: 'Zuletzt geöffnet', tell: 'Neue melden', remove: 'Löschen', actions: 'Aktionen für {name}', rename: 'Umbenennen',
    save: 'Suche speichern', saveTitle: 'Diese Suche speichern', name: 'Name', keep: 'Speichern', cancel: 'Abbrechen', tellHint: 'Die Glocke meldet es, wenn ein hochgeladenes oder abgelegtes Dokument passt.',
    savedAs: 'Suche {name} gespeichert', deleted: 'Suche {name} gelöscht', telling: 'Neue Dokumente in {name} werden gemeldet', silent: 'Neue Dokumente in {name} werden nicht mehr gemeldet', renamed: '{name} heißt jetzt {to}',
    none: 'Nichts gefunden zu {words}', noneFilters: 'Nichts passt zu den Filtern', where: 'Durchsucht: {documents}, in allen Ordnern, die Sie öffnen können.', whereNone: 'Hier liegt noch kein Dokument.', unquoted: 'Ohne Anführungszeichen suchen ({n})', unfiltered: 'Filter aufheben ({n})', alone: 'Nur „{word}“ ({n})',
    failed: 'Die Suche hat nicht geantwortet. {reason}', silence: 'Die Suche hat nicht geantwortet', stale: 'Was hier steht, ist von der Suche davor.',
    keys: { group: 'Suche', field: 'Alle Dokumente durchsuchen', back: 'Zurück ins Suchfeld', results: 'In die Treffer', open: 'Dokument öffnen' },
  },
}
