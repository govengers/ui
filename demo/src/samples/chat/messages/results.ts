// The words of the search and of a person beside it.
const en = {
  title: 'Search', field: 'Search everything', show: 'What was found', list: 'Results', around: 'Around it', aroundText: 'What was said around a result stands here.', open: 'Open',
  kinds: { messages: 'Messages', files: 'Files', people: 'People', channels: 'Channels' },
  has: 'Message', hasKinds: { file: 'with a file', decision: 'with a question to decide', reaction: 'with a reaction', mention: 'with your name' },
  order: 'Order', newest: 'Newest first', best: 'Best match', threadIn: 'Thread in {place}',
  begin: 'What you search for and messages that name you will stand here.', recent: 'Searched last', naming: 'Messages that name you', hint: 'Type from:petra, in:drawings or has:file and a space to narrow the search without the mouse.',
  count: 'Nothing found | {n} result | {n} results', without: 'Show {n} without “{filter}”', withoutAll: 'Search without filters',
  offline: 'No connection. The search goes on when it is back.', failed: 'The search did not answer.', all: 'Search messages for “{text}”', here: 'Search {name} for “{text}”', within: 'Search in {name}',
}
const de: typeof en = {
  title: 'Suchen', field: 'Alles durchsuchen', show: 'Was gefunden wurde', list: 'Treffer', around: 'Umgebung', aroundText: 'Was um einen Treffer herum gesagt wurde, steht hier.', open: 'Öffnen',
  kinds: { messages: 'Nachrichten', files: 'Dateien', people: 'Personen', channels: 'Kanäle' },
  has: 'Nachricht', hasKinds: { file: 'mit Datei', decision: 'mit Frage zu entscheiden', reaction: 'mit Reaktion', mention: 'mit deinem Namen' },
  order: 'Reihenfolge', newest: 'Neueste zuerst', best: 'Beste Treffer', threadIn: 'Thread in {place}',
  begin: 'Hier stehen dann deine letzten Suchen und Nachrichten, die dich nennen.', recent: 'Zuletzt gesucht', naming: 'Nachrichten, die dich nennen', hint: 'Mit von:petra, in:drawings oder has:datei und einem Leerzeichen grenzt du die Suche ohne Maus ein.',
  count: 'Nichts gefunden | {n} Treffer | {n} Treffer', without: '{n} ohne „{filter}“ zeigen', withoutAll: 'Ohne Filter suchen',
  offline: 'Keine Verbindung. Die Suche geht weiter, wenn sie wieder da ist.', failed: 'Die Suche hat nicht geantwortet.', all: 'Nachrichten nach „{text}“ durchsuchen', here: '{name} nach „{text}“ durchsuchen', within: 'In {name} suchen',
}
export const results = { en, de }
