// Two versions of a document against each other.
export const compare = {
  en: {
    title: 'What changed', label: 'Version {n}, {day}, {person}', older: 'Older version', newer: 'Newer version', against: 'against',
    quote: { changed: '{title}: {was} became {now}.', reworded: '{title} was reworded.', removed: '{title} was taken out.', added: '{title} is new.' },
    noText: '{versions} has no text, so nothing can be compared for you. Both lie side by side. | {versions} have no text, so nothing can be compared for you. Both lie side by side.',
    same: 'Version {a} and {b} say the same.', sizes: 'Only the files differ: {a} and {b}.', why: '{person} wrote: {text}',
    one: 'There is only one version', oneText: 'Once somebody adds another one, the two can be compared here.', toDocument: 'To the document',
  },
  de: {
    title: 'Was sich geändert hat', label: 'Version {n}, {day}, {person}', older: 'Ältere Version', newer: 'Neuere Version', against: 'gegen',
    quote: { changed: '{title}: aus {was} wurde {now}.', reworded: '{title} ist anders formuliert.', removed: '{title} ist gestrichen.', added: '{title} ist neu.' },
    noText: '{versions} hat keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Beide liegen nebeneinander. | {versions} haben keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Beide liegen nebeneinander.',
    same: 'Version {a} und {b} haben denselben Wortlaut.', sizes: 'Nur die Dateien unterscheiden sich: {a} und {b}.', why: '{person} schreibt dazu: {text}',
    one: 'Es gibt nur eine Version', oneText: 'Sobald jemand eine weitere hinzufügt, lassen sich beide hier vergleichen.', toDocument: 'Zum Dokument',
  },
}
