// One document: its pages, what is known of it, its versions, who decides, what happened.
export const document = {
  en: {
    panel: 'About this document', desk: 'Desk',
    tabs: { details: 'Details', versions: 'Versions', approval: 'Approval', activity: 'Activity' },
    status: {
      mine: 'Waits for you, {due}', waits: 'Waits for {people}, {due}', sentBack: 'Sent back by {person}', sentBackOwn: 'Sent back by you', approved: 'Approved', draft: 'Draft', incoming: 'To file', hold: 'On hold', trashed: 'In the trash',
    },
    actions: { share: 'Share', newVersion: 'New version', print: 'Print', download: 'Download', rename: 'Rename', trash: 'Move to trash', file: 'File it on the desk' },
    /** Why it has to stay, beside "Move to trash". */
    stays: { kept: 'Must be kept until {day}', running: 'The contract is still running', approval: 'Not while it is in approval', hold: 'On hold: {text}' },
    older: 'Version {n} of {all}, not the current one.', olderChanged: 'One thing has changed since. | {n} things have changed since.', olderSame: 'The words are the same.', toCurrent: 'Show the current one', compare: 'Compare',
    trashed: 'In the trash since {when}.', restore: 'Restore', restored: '{title} is back in {path}', trashDone: '{title} is in the trash',
    failed: 'The document did not load', stale: 'This is how it stood a moment ago.', notFound: 'There is no document {id}', notFoundText: 'It was destroyed, or the link is wrong.', toDesk: 'To the desk',
    read: 'Read from the page', archive: 'In the archive',
    locked: 'It is in approval, so nothing changes here until it was decided.', withdrawFirst: 'Withdraw', then: 'What version {n} says.',
    saved: '{field} of {title} changed', moved: '{title} is in {path} now', unsure: 'Hard to read on the page, please check',
    type: 'Type', partner: 'Company', date: 'Date', owner: 'Owner', folder: 'Folder', tags: 'Tags', noTags: 'No tags', paperCopy: 'Paper original', noPaper: 'None', title: 'Title', number: 'Number', came: 'Came', kept: 'Kept',
    cameHow: '{source}, {when}',
    keptFor: { until: 'Until {day}', untilWhy: 'Until {day}: {why}', inUse: 'As long as it is in use', afterEnd: '{years} years after its end', open: 'Not decided yet', hold: 'On hold: {text}' },
    versions: {
      list: 'Versions of {title}', current: 'Current', by: '{person}, {pages}', pages: 'one page | {n} pages', copy: 'Version {n} once more', first: 'The first version', oldest: 'The oldest one in the archive', noText: 'It has no text to compare.',
      makeCurrent: 'Make current', makeCurrentHint: 'Version {n} comes on top as version {next}. Nothing is overwritten.', madeCurrent: 'Version {n} of {title} is current again, as version {next}',
      whole: 'Version {n}', new: 'New version',
    },
    newVersion: { title: 'New version of {title}', file: 'File', about: 'What is new', aboutHint: 'It stands in the list of versions.', restarts: 'The approval begins again, with {people}.', missing: 'Choose the file.', upload: 'Add version {n}', done: 'Version {n} of {title} added' },
    approval: {
      nobody: 'Nobody has been asked', nobodyText: 'Ask the people who have to agree. They find it on their desk.', askAgain: 'Ask again', asked: '{person} asked {when}.', askedOwn: 'You asked {when}.', version: 'For version {n}.', earlier: 'Earlier approvals', earlierOf: 'Version {n}, {day}', withdrawn: 'withdrawn',
    },
    note: {
      new: 'New note', tool: 'Note', title: 'Note {n}', on: 'Note {n} on {place}', text: 'Note', placeholder: 'What should the others know?', add: 'Add note', done: 'Note {n} added', resolve: 'Settle', resolved: 'Note {n} settled', settled: 'Settled', cancel: 'Discard',
    },
    did: {
      thePage: 'the page',
      arrived: { mail: 'Came by mail', scan: 'Was scanned', upload: 'Was uploaded', created: 'wrote it here' },
      askedApproval: 'asked for approval of {object}', approved: 'approved', sentBack: 'sent it back', handedOver: 'handed it over to {to}', version: 'added {object}', copied: 'made version {copyOf} current again as {object}',
      noted: 'made a note on {object}', resolvedNote: 'settled the note on {object}', shared: 'shared it with {to}', opened: 'opened the shared link',
      filed: 'filed it in {to}', moved: 'moved it from {from} to {to}', tagged: 'changed the tags', changed: 'made a change', trashed: 'moved it to the trash', restored: 'took it out of the trash', held: 'put it on hold', released: 'released the hold', keptLonger: 'keeps it until {to}', withdrew: 'withdrew the approval', reminded: 'reminded {to}',
    },
    rename: { title: 'Rename', name: 'Name', save: 'Rename', done: 'Its name is {title} now' },
    cancel: 'Cancel',
    keys: { group: 'Document', note: 'Put a note on the page', versions: 'Versions', compare: 'Compare with the version before', approve: 'Approve', sendBack: 'Send back' },
  },
  de: {
    panel: 'Über dieses Dokument', desk: 'Eingang',
    tabs: { details: 'Details', versions: 'Versionen', approval: 'Freigabe', activity: 'Verlauf' },
    status: {
      mine: 'Wartet auf dich, {due}', waits: 'Wartet auf {people}, {due}', sentBack: 'Zurückgegeben von {person}', sentBackOwn: 'Von dir zurückgegeben', approved: 'Freigegeben', draft: 'Entwurf', incoming: 'Abzulegen', hold: 'Löschsperre', trashed: 'Im Papierkorb',
    },
    actions: { share: 'Teilen', newVersion: 'Neue Version', print: 'Drucken', download: 'Herunterladen', rename: 'Umbenennen', trash: 'In den Papierkorb', file: 'Im Eingang ablegen' },
    stays: { kept: 'Bis {day} aufzubewahren', running: 'Der Vertrag läuft noch', approval: 'Nicht während der Freigabe', hold: 'Löschsperre: {text}' },
    older: 'Version {n} von {all}, nicht die aktuelle.', olderChanged: 'Seitdem hat sich eine Stelle geändert. | Seitdem haben sich {n} Stellen geändert.', olderSame: 'Der Wortlaut ist derselbe.', toCurrent: 'Aktuelle zeigen', compare: 'Vergleichen',
    trashed: 'Im Papierkorb seit {when}.', restore: 'Wiederherstellen', restored: '{title} liegt wieder in {path}', trashDone: '{title} liegt im Papierkorb',
    failed: 'Das Dokument wurde nicht geladen', stale: 'So sah es eben noch aus.', notFound: 'Ein Dokument {id} gibt es nicht', notFoundText: 'Es wurde vernichtet, oder der Link stimmt nicht.', toDesk: 'Zum Eingang',
    read: 'Von der Seite gelesen', archive: 'In der Ablage',
    locked: 'Es ist in Freigabe. Bis zur Entscheidung bleibt hier alles, wie es ist.', withdrawFirst: 'Zurückziehen', then: 'So steht es in Version {n}.',
    saved: '{field} von {title} geändert', moved: '{title} liegt jetzt in {path}', unsure: 'Auf der Seite schlecht lesbar, bitte prüfen',
    type: 'Art', partner: 'Firma', date: 'Datum', owner: 'Zuständig', folder: 'Ordner', tags: 'Schlagwörter', noTags: 'Keine Schlagwörter', paperCopy: 'Original auf Papier', noPaper: 'Keines', title: 'Titel', number: 'Nummer', came: 'Gekommen', kept: 'Aufbewahrung',
    cameHow: '{source}, {when}',
    keptFor: { until: 'Bis {day}', untilWhy: 'Bis {day}: {why}', inUse: 'Solange es gebraucht wird', afterEnd: '{years} Jahre nach dem Ende', open: 'Noch nicht entschieden', hold: 'Löschsperre: {text}' },
    versions: {
      list: 'Versionen von {title}', current: 'Aktuell', by: '{person}, {pages}', pages: 'eine Seite | {n} Seiten', copy: 'Noch einmal Version {n}', first: 'Die erste Version', oldest: 'Die älteste im Archiv', noText: 'Ohne Text, der sich vergleichen ließe.',
      makeCurrent: 'Zur aktuellen machen', makeCurrentHint: 'Version {n} liegt dann als Version {next} obenauf. Nichts wird überschrieben.', madeCurrent: 'Version {n} von {title} ist wieder aktuell, als Version {next}',
      whole: 'Version {n}', new: 'Neue Version',
    },
    newVersion: { title: 'Neue Version von {title}', file: 'Datei', about: 'Was ist neu', aboutHint: 'Steht in der Liste der Versionen.', restarts: 'Die Freigabe beginnt von vorn und wartet wieder auf {people}.', missing: 'Wähl die Datei.', upload: 'Version {n} hinzufügen', done: 'Version {n} von {title} hinzugefügt' },
    approval: {
      nobody: 'Noch niemand gefragt', nobodyText: 'Frag, wer zustimmen muss. Es liegt dann in deren Eingang.', askAgain: 'Noch einmal fragen', asked: '{person} hat gefragt, {when}.', askedOwn: 'Du hast gefragt, {when}.', version: 'Für Version {n}.', earlier: 'Frühere Freigaben', earlierOf: 'Version {n}, {day}', withdrawn: 'zurückgezogen',
    },
    note: {
      new: 'Neue Notiz', tool: 'Notiz', title: 'Notiz {n}', on: 'Notiz {n} zu {place}', text: 'Notiz', placeholder: 'Was sollen die anderen wissen?', add: 'Notiz hinzufügen', done: 'Notiz {n} hinzugefügt', resolve: 'Erledigt', resolved: 'Notiz {n} erledigt', settled: 'Erledigt', cancel: 'Verwerfen',
    },
    did: {
      thePage: 'der Seite',
      arrived: { mail: 'Kam per E-Mail', scan: 'Wurde gescannt', upload: 'Wurde hochgeladen', created: 'hat es hier geschrieben' },
      askedApproval: 'hat um Freigabe von {object} gebeten', approved: 'hat freigegeben', sentBack: 'hat es zurückgegeben', handedOver: 'hat an {to} übergeben', version: 'hat {object} hinzugefügt', copied: 'hat Version {copyOf} als {object} wieder zur aktuellen gemacht',
      noted: 'hat eine Notiz zu {object} geschrieben', resolvedNote: 'hat die Notiz zu {object} erledigt', shared: 'hat es mit {to} geteilt', opened: 'hat den Link geöffnet',
      filed: 'hat es in {to} abgelegt', moved: 'hat es von {from} nach {to} verschoben', tagged: 'hat die Schlagwörter geändert', changed: 'hat etwas geändert', trashed: 'hat es in den Papierkorb gelegt', restored: 'hat es aus dem Papierkorb geholt', held: 'hat eine Löschsperre gesetzt', released: 'hat die Löschsperre aufgehoben', keptLonger: 'bewahrt es bis {to} auf', withdrew: 'hat die Freigabe zurückgezogen', reminded: 'hat {to} erinnert',
    },
    rename: { title: 'Umbenennen', name: 'Name', save: 'Umbenennen', done: 'Es heißt jetzt {title}' },
    cancel: 'Abbrechen',
    keys: { group: 'Dokument', note: 'Notiz auf die Seite setzen', versions: 'Versionen', compare: 'Mit der Version davor vergleichen', approve: 'Freigeben', sendBack: 'Zurückgeben' },
  },
}
