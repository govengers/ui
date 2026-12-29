// Two versions of a document against each other.
export const compare = {
  en: {
    title: 'What changed', of: '{title}: what changed', label: 'Version {n}, {day}, {person}', older: 'Older version', newer: 'Newer version',
    quote: { changed: '{title}: {was} became {now}.', reworded: '{title} was reworded.', removed: '{title} was removed.', added: '{title} is new.' },
    noText: '{versions} has no text, so nobody can compare the words for you. Here are both. | {versions} have no text, so nobody can compare the words for you. Here are both.',
    same: 'Version {a} and {b} say the same.', sizes: 'Only the files differ: {a} and {b}.', why: '{person} wrote: “{text}”',
    one: 'There is only one version', oneText: 'Once somebody adds another one, the two can be compared here.', toDocument: 'To the document',
  },
  de: {
    title: 'Was sich geändert hat', of: '{title}: Änderungen', label: 'Version {n}, {day}, {person}', older: 'Ältere Version', newer: 'Neuere Version',
    quote: { changed: '{title}: aus {was} wurde {now}.', reworded: '{title} ist anders formuliert.', removed: '{title} ist entfernt.', added: '{title} ist neu.' },
    noText: '{versions} hat keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Hier sind beide. | {versions} haben keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Hier sind beide.',
    same: 'Version {a} und {b} haben denselben Wortlaut.', sizes: 'Nur die Dateien unterscheiden sich: {a} und {b}.', why: '{person} schreibt dazu: „{text}“',
    one: 'Es gibt nur eine Version', oneText: 'Sobald jemand eine weitere hinzufügt, lassen sich beide hier vergleichen.', toDocument: 'Zum Dokument',
  },
}
