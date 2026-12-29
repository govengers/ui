// What the server writes by itself (a notification, why a job stopped, how far it has come), in the language
// of whoever reads it. A real one knows its person; this one is told by `speak`. What people wrote, a note
// or a question in quotation marks, stays in their words.
type Row = { id: string } & Record<string, unknown>
interface Store { tables: object; update: (table: never, id: string, changes: never) => unknown }

const sentences: readonly [RegExp, string][] = [
  [/^The customer export is ready$/, 'Der Export der Kunden ist fertig'],
  [/^The import of the address list stopped$/, 'Der Import der Adressliste ist abgebrochen'],
  [/^The address service did not answer\. Nothing was changed\.$/, 'Der Adressdienst hat nicht geantwortet. Geändert wurde nichts.'],
  [/^the address service did not answer$/, 'der Adressdienst hat nicht geantwortet'],
  [/^(.+) asks you to ship (.+)$/, '$1 bittet dich, $2 zu versenden'],
  [/^(.+) asks you to release (.+)$/, '$1 bittet dich, die Pause von $2 zu beenden'],
  [/^Order (.+) was paid$/, 'Bestellung $1 wurde bezahlt'],
  [/^(.+) handed you (.+)$/, '$1 hat dir $2 übergeben'],
  [/^A new customer from (.+)\.$/, 'Ein neuer Kunde aus $1.'],
  [/^row (\d+) of (\d+)$/, 'Zeile $1 von $2'],
  [/^month (\d+) of (\d+)$/, 'Monat $1 von $2'],
  [/^step (\d+) of (\d+)$/, 'Schritt $1 von $2'],
]
/** Where such sentences stand. */
const places: Readonly<Record<string, readonly string[]>> = { notifications: ['title', 'body'], jobs: ['error', 'progressMessage'] }

let german = false
/** The English sentence behind each German one, for the way back. */
const english = new Map<string, string>()

/** A sentence of the server as it is written now; one that it does not know stays. */
export function written(text: string): string {
  if (!german) return english.get(text) ?? text
  const known = sentences.find(([sentence]) => sentence.test(text))
  if (known === undefined) return text
  const said = text.replace(...known)
  english.set(said, text)
  return said
}

/** From now on the server writes in this language, and what it has written before stands in it, too. */
export function speak(store: Store, locale: string): void {
  german = locale.startsWith('de')
  for (const [table, fields] of Object.entries(places)) {
    for (const row of (store.tables as Record<string, readonly Row[] | undefined>)[table] ?? []) {
      const changes = Object.fromEntries(fields.flatMap((field) => {
        const text = row[field]
        return typeof text === 'string' && written(text) !== text ? [[field, written(text)]] : []
      }))
      if (Object.keys(changes).length > 0) store.update(table as never, row.id, changes as never)
    }
  }
}
