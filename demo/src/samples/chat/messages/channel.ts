// The words of a channel and what stands beside it: where its questions stand, pins, people, how it is set up.
const en = {
  about: {
    title: 'About this channel', short: 'About', standing: 'Where it stands', pinned: 'Pinned', files: 'Files', people: 'People', settings: 'Settings',
    all: 'Show all', fewer: 'Show fewer', morePeople: '{n} more', others: 'And {n} other | And {n} others', addPeople: 'Add people',
    yours: 'you by {time}', theirs: '{name} by {time}',
    purpose: 'Purpose', noPurpose: 'What is this channel for?', purposeChanged: 'Purpose changed',
    tells: 'Tells you about', inCatchUp: 'In Catch up', made: 'Made by', madeBy: '{name}, {date}', archived: 'Archived',
    level: { general: 'As everywhere', all: 'Every message', addressed: 'What names you or asks you', none: 'Nothing' },
    levelChanged: 'It tells you: {level}',
    follow: { yes: 'All that is new', no: 'What is meant for you' }, nowFollowed: 'What is new in {name} stands in Catch up', notFollowed: '{name} does not stand in Catch up any more',
    leave: 'Leave channel', left: 'You left {name}', leaveTitle: 'Leave {name}?', leaveText: 'It is private. To come back you need an invitation from somebody who is in it.', stay: 'Stay',
    archive: 'Archive', reopen: 'Open it again', nowArchived: '{name} archived', nowOpen: '{name} is open again',
  },
  thread: { name: 'Name of the thread', change: 'Rename', named: 'The thread is called {title}', unnamed: 'The thread has its first name again', follow: 'Following. Its replies come to Catch up', followNot: 'Not following. Only what names you comes to Catch up' },
  people: { title: 'Add people to {name}', who: 'Who', add: 'Add', added: '{names} added to {name}', everybody: 'Everybody is in this channel already.' },
}
const de: typeof en = {
  about: {
    title: 'Über diesen Kanal', short: 'Über', standing: 'Stand der Dinge', pinned: 'Angeheftet', files: 'Dateien', people: 'Personen', settings: 'Einstellungen',
    all: 'Alle zeigen', fewer: 'Weniger zeigen', morePeople: '{n} weitere', others: 'Und {n} weitere Person | Und {n} weitere Personen', addPeople: 'Personen hinzufügen',
    yours: 'du bis {time}', theirs: '{name} bis {time}',
    purpose: 'Zweck', noPurpose: 'Wofür ist dieser Kanal?', purposeChanged: 'Zweck geändert',
    tells: 'Meldet dir', inCatchUp: 'Im Aufholen', made: 'Angelegt von', madeBy: '{name}, {date}', archived: 'Archiviert',
    level: { general: 'Wie überall', all: 'Jede Nachricht', addressed: 'Was dich nennt oder fragt', none: 'Nichts' },
    levelChanged: 'Er meldet dir: {level}',
    follow: { yes: 'Alles, was neu ist', no: 'Was für dich bestimmt ist' }, nowFollowed: 'Neues aus {name} steht im Aufholen', notFollowed: '{name} steht nicht mehr im Aufholen',
    leave: 'Kanal verlassen', left: 'Du hast {name} verlassen', leaveTitle: '{name} verlassen?', leaveText: 'Er ist privat. Zurück kommst du nur, wenn dich jemand einlädt, der darin ist.', stay: 'Bleiben',
    archive: 'Archivieren', reopen: 'Wieder öffnen', nowArchived: '{name} archiviert', nowOpen: '{name} ist wieder offen',
  },
  thread: { name: 'Name des Threads', change: 'Umbenennen', named: 'Der Thread heißt {title}', unnamed: 'Der Thread hat wieder seinen ersten Namen', follow: 'Du folgst. Antworten kommen ins Aufholen', followNot: 'Du folgst nicht. Nur was dich nennt, kommt ins Aufholen' },
  people: { title: 'Personen zu {name} hinzufügen', who: 'Wer', add: 'Hinzufügen', added: '{names} zu {name} hinzugefügt', everybody: 'Alle sind schon in diesem Kanal.' },
}
export const channel = { en, de }
