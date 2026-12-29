// Two versions of a document against each other.
export const compare = {
  en: {
    title: 'What changed', of: '{title}: what changed', line: 'Version {a} to {b}, {title}', label: 'Version {n}, {day}, {person}', older: 'Older version', newer: 'Newer version',
    quote: { changed: '{title}: {what}.', became: '{was} became {now}', says: '{title}: version {to} now says “{now}”', reworded: '{title} was reworded in version {to}.', removed: '{title}: version {to} no longer says “{was}”', added: '{title}: version {to} adds “{now}”' },
    notThere: 'This document has no version {n}. These are versions {a} and {b}.', come: 'Version {n} of {title} has just come', comeWaits: 'It is the one that waits for an answer now.', comeShow: 'Compare {a} and {b}',
    noText: '{versions} has no text, so nobody can compare the words for you. Here are both. | {versions} have no text, so nobody can compare the words for you. Here are both.',
    same: 'Version {a} and {b} say the same.', sizes: 'Only the files differ: {a} and {b}.', why: '{person} wrote: “{text}”',
    one: 'There is only one version', oneText: 'Once somebody adds another one, the two can be compared here.', toDocument: 'To the document',
  },
  de: {
    title: 'Was sich geändert hat', of: '{title}: Änderungen', line: 'Version {a} zu {b}, {title}', label: 'Version {n}, {day}, {person}', older: 'Ältere Version', newer: 'Neuere Version',
    quote: { changed: '{title}: {what}.', became: 'aus {was} wurde {now}', says: '{title}: In Version {to} steht jetzt „{now}“', reworded: '{title} ist in Version {to} anders formuliert.', removed: '{title}: In Version {to} fehlt „{was}“', added: '{title}: In Version {to} steht neu „{now}“' },
    notThere: 'Eine Version {n} hat dieses Dokument nicht. Hier stehen Version {a} und {b}.', come: 'Version {n} von {title} ist gerade gekommen', comeWaits: 'Sie wartet jetzt auf eine Antwort.', comeShow: '{a} und {b} vergleichen',
    noText: '{versions} hat keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Hier sind beide. | {versions} haben keinen Text, ein Vergleich Wort für Wort ist nicht möglich. Hier sind beide.',
    same: 'Version {a} und {b} haben denselben Wortlaut.', sizes: 'Nur die Dateien unterscheiden sich: {a} und {b}.', why: '{person} schreibt dazu: „{text}“',
    one: 'Es gibt nur eine Version', oneText: 'Sobald jemand eine weitere hinzufügt, lassen sich beide hier vergleichen.', toDocument: 'Zum Dokument',
  },
}
