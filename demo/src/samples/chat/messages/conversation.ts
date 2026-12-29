// The words of a channel and what stands beside it: where its questions stand, pins, people, how it is set up.
const en = {
  about: {
    title: 'About this channel', short: 'About', standing: 'Where it stands', pinned: 'Pinned', files: 'Files', people: 'People', settings: 'Settings',
    all: 'Show all', fewer: 'Show fewer', morePeople: '{n} more', others: 'And {n} other | And {n} others', addPeople: 'Add people',
    yours: 'your answer by {time}', theirs: '{name} answers by {time}',
    purpose: 'Purpose', noPurpose: 'What is this channel for?', purposeChanged: 'Purpose changed',
    tells: 'Tells you about', inCatchUp: 'In Catch up', made: 'Made by', madeBy: '{name}, {date}', archived: 'Archived',
    level: { general: 'As everywhere', all: 'Every message', addressed: 'What mentions you or asks you', none: 'Nothing' },
    levelChanged: 'It tells you: {level}',
    follow: { yes: 'All that is new', no: 'What is meant for you' },
    begun: '{name} started this channel on {date}', begunByYou: 'You started this channel on {date}', first: 'Write the first message',
  },
  thread: { name: 'Name of the thread', change: 'Rename', named: 'The thread is called {title}', unnamed: 'The thread has its first name again', follow: 'Following. Its replies come to Catch up', followNot: 'Not following. Only what mentions you comes to Catch up' },
  kept: { back: 'Message comes back {when}', open: 'Message kept for later', until: 'Comes back {when}', later: 'Kept for later' },
  send: {
    today: 'Send today, {time}', tomorrow: 'Send tomorrow, {time}', monday: 'Send on Monday, {time}', pickTitle: 'Send later', day: 'Day', time: 'Time', drop: 'Let go to attach to {name}', pickAction: 'Send then',
    planned: 'It goes out {when}', goesOut: 'Goes out {when}:', change: 'Change', cancel: 'Do not send it', cancelled: 'It is not sent',
    also: 'Post in {name}, too', alsoRead: '{n} person will see it | {n} people will see it', wasAlso: 'Also in {name}', from: 'In the thread {title}',
  },
  ask: {
    open: 'Ask for a decision', hint: 'One person answers with a press, until the time you set', title: 'Ask for a decision', what: 'What is to be decided', whatExample: 'Order the pane by express?', who: 'Who decides', until: 'Answer until',
    details: 'What it takes to decide', detail: 'Detail', detailExample: 'Supplier', value: 'Its value', valueExample: 'Brenholm Glass', addDetail: 'Add a detail', removeDetail: 'Remove this detail', along: 'Goes along: {files}', lost: '{files} could not be taken. Ask again to send the question without it.', send: 'Ask', sendTo: 'Ask {name}',
  },
  people: { write: 'New message', writeHint: 'Several people make a group.', writeAct: 'Write', title: 'Add people to {name}', who: 'Who', add: 'Add', added: '{names} added to {name}', everybody: 'Everybody is in this channel already.', notHere: '{names} is not in this channel and does not see this. | {names} are not in this channel and do not see this.', addNamed: 'Add {names}', notNow: 'Not now' },
}
const de: typeof en = {
  about: {
    title: 'Über diesen Kanal', short: 'Info', standing: 'Stand der Dinge', pinned: 'Angeheftet', files: 'Dateien', people: 'Personen', settings: 'Einstellungen',
    all: 'Alle zeigen', fewer: 'Weniger zeigen', morePeople: '{n} weitere', others: 'Und {n} weitere Person | Und {n} weitere Personen', addPeople: 'Personen hinzufügen',
    yours: 'deine Antwort bis {time}', theirs: '{name} antwortet bis {time}',
    purpose: 'Zweck', noPurpose: 'Wofür ist dieser Kanal?', purposeChanged: 'Zweck geändert',
    tells: 'Meldet dir', inCatchUp: 'Im Aufholen', made: 'Angelegt von', madeBy: '{name}, {date}', archived: 'Archiviert',
    level: { general: 'Wie überall', all: 'Jede Nachricht', addressed: 'Was dich erwähnt oder fragt', none: 'Nichts' },
    levelChanged: 'Er meldet dir: {level}',
    follow: { yes: 'Alles, was neu ist', no: 'Was für dich bestimmt ist' },
    begun: '{name} hat diesen Kanal am {date} angelegt', begunByYou: 'Du hast diesen Kanal am {date} angelegt', first: 'Erste Nachricht schreiben',
  },
  thread: { name: 'Name des Threads', change: 'Umbenennen', named: 'Der Thread heißt {title}', unnamed: 'Der Thread hat wieder seinen ersten Namen', follow: 'Du folgst. Antworten kommen ins Aufholen', followNot: 'Du folgst nicht. Nur was dich erwähnt, kommt ins Aufholen' },
  kept: { back: 'Nachricht kommt {when} zurück', open: 'Nachricht für später gemerkt', until: 'Kommt {when} zurück', later: 'Für später gemerkt' },
  send: {
    today: 'Heute um {time} senden', tomorrow: 'Morgen um {time} senden', monday: 'Montag um {time} senden', pickTitle: 'Später senden', day: 'Tag', time: 'Uhrzeit', drop: 'Loslassen zum Anhängen in {name}', pickAction: 'Dann senden',
    planned: 'Wird {when} gesendet', goesOut: 'Wird {when} gesendet:', change: 'Ändern', cancel: 'Nicht senden', cancelled: 'Wird nicht gesendet',
    also: 'Auch in {name} zeigen', alsoRead: '{n} Person sieht es | {n} Personen sehen es', wasAlso: 'Auch in {name}', from: 'Im Thread {title}',
  },
  ask: {
    open: 'Um Entscheidung bitten', hint: 'Eine Person antwortet mit einem Klick, bis zu der Zeit, die du setzt', title: 'Um Entscheidung bitten', what: 'Was zu entscheiden ist', whatExample: 'Die Scheibe per Express bestellen?', who: 'Wer entscheidet', until: 'Antwort bis',
    details: 'Was man dazu wissen muss', detail: 'Angabe', detailExample: 'Lieferant', value: 'Wert', valueExample: 'Brenholm Glass', addDetail: 'Angabe hinzufügen', removeDetail: 'Diese Angabe entfernen', along: 'Geht mit: {files}', lost: '{files} wurde nicht angenommen. Frage noch einmal, um die Frage ohne die Datei zu senden.', send: 'Fragen', sendTo: '{name} fragen',
  },
  people: { write: 'Neue Nachricht', writeHint: 'Mehrere Personen werden eine Gruppe.', writeAct: 'Schreiben', title: 'Personen zu {name} hinzufügen', who: 'Wer', add: 'Hinzufügen', added: '{names} zu {name} hinzugefügt', everybody: 'Alle sind schon in diesem Kanal.', notHere: '{names} ist nicht in diesem Kanal und sieht das nicht. | {names} sind nicht in diesem Kanal und sehen das nicht.', addNamed: '{names} hinzufügen', notNow: 'Nicht jetzt' },
}
export const conversation = { en, de }
