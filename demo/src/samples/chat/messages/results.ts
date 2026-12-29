// The words of the search and of a person beside it.
const en = {
  title: 'Search', field: 'Search everything', show: 'What was found', list: 'Results', around: 'Around it', aroundText: 'Choose a result to read what was said before and after it.', open: 'Open', you: 'you',
  kinds: { messages: 'Messages', files: 'Files', people: 'People', channels: 'Channels' },
  has: 'Message', hasKinds: { file: 'with a file', decision: 'with a decision', reaction: 'with a reaction', mention: 'with your name' },
  order: 'Order', newest: 'Newest first', best: 'Best match', threadIn: 'Thread in {place}', answers: '{name}: “{question}” {answer}',
  noneOf: { messages: 'No message matches “{query}”', files: 'No file matches “{query}”', people: 'Nobody matches “{query}”', channels: 'No channel matches “{query}”' },
  instead: { messages: 'Show {n} message | Show {n} messages', files: 'Show {n} file | Show {n} files', people: 'Show {n} person | Show {n} people', channels: 'Show {n} channel | Show {n} channels' },
  begin: 'What you search for and messages that mention you will stand here.', recent: 'Searched last', naming: 'Messages that mention you', hint: 'Type from:petra, in:drawings or has:file and a space to narrow the search without the mouse.',
  count: 'Nothing found | {n} result | {n} results', without: 'Show {n} without “{filter}”', withoutAll: 'Search without filters', only: 'Show {n} with “{word}”',
  offline: 'No connection. The search goes on when it is back.', failed: 'The search did not answer.', all: 'Search messages for “{text}”', here: 'Search {name} for “{text}”', within: 'Search in {name}',
}
const de: typeof en = {
  title: 'Suchen', field: 'Alles durchsuchen', show: 'Was gefunden wurde', list: 'Treffer', around: 'Im Zusammenhang', aroundText: 'Wähle einen Treffer, um zu lesen, was davor und danach gesagt wurde.', open: 'Öffnen', you: 'dich',
  kinds: { messages: 'Nachrichten', files: 'Dateien', people: 'Personen', channels: 'Kanäle' },
  has: 'Nachricht', hasKinds: { file: 'mit Datei', decision: 'mit Entscheidung', reaction: 'mit Reaktion', mention: 'mit deinem Namen' },
  order: 'Reihenfolge', newest: 'Neueste oben', best: 'Beste Treffer', threadIn: 'Thread in {place}', answers: '{name}: „{question}“ {answer}',
  noneOf: { messages: 'Keine Nachricht passt zu „{query}“', files: 'Keine Datei passt zu „{query}“', people: 'Niemand passt zu „{query}“', channels: 'Kein Kanal passt zu „{query}“' },
  instead: { messages: '{n} Nachricht zeigen | {n} Nachrichten zeigen', files: '{n} Datei zeigen | {n} Dateien zeigen', people: '{n} Person zeigen | {n} Personen zeigen', channels: '{n} Kanal zeigen | {n} Kanäle zeigen' },
  begin: 'Hier stehen dann deine letzten Suchen und Nachrichten, die dich erwähnen.', recent: 'Zuletzt gesucht', naming: 'Nachrichten, die dich erwähnen', hint: 'Mit von:petra, in:drawings oder has:datei und einem Leerzeichen grenzt du die Suche ohne Maus ein.',
  count: 'Nichts gefunden | {n} Treffer | {n} Treffer', without: '{n} ohne „{filter}“ zeigen', withoutAll: 'Ohne Filter suchen', only: '{n} mit „{word}“ zeigen',
  offline: 'Keine Verbindung. Die Suche geht weiter, wenn sie wieder da ist.', failed: 'Die Suche hat nicht geantwortet.', all: 'Nachrichten nach „{text}“ durchsuchen', here: '{name} nach „{text}“ durchsuchen', within: 'In {name} suchen',
}
export const results = { en, de }
