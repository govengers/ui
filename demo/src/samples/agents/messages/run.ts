// One run.
export const run = {
  en: {
    number: 'Run', agent: 'Agent', version: '{agent}, version {n}', noLimit: '{cost}, no limit set', limit: '{cost} of {limit} at most', continues: 'Goes on from', goesOn: 'Goes on in', tried: 'Tried again in', inState: '{run}, {state}', begun: 'under a minute', worked: 'Worked for', waits: 'Waits for you', waitsDue: '{time}, due {due}', waitsLate: '{time}, due {due}, {late} late', toDesk: 'Back to the Desk',
    told: 'said', decide: 'Decide now', retry: 'Try from here', files: 'Changed so far',
    unread: 'This run could not be read', missing: 'There is no run {id}',
    discard: 'Discard {n} changed file | Discard {n} changed files', discardTitle: 'Discard {n} changed file? | Discard {n} changed files?', discardText: 'The run ends, and what it changed is gone. What it found out stays here.',
    side: 'Show', activity: 'Activity', trace: 'Trace', copy: 'Copy the link', copied: 'Link copied', passed: 'passed', failed: 'failed', passedAll: '{n} passed', failedOf: '{failed} of {of} failed', changedLines: 'What it changed', whole: 'All of it', asked: 'Asked', inChat: 'in the chat', cameBack: 'Came back', showAll: 'Show all {n} lines', lastSeen: 'last seen {time}', planAt: '{done} of {of} done', planNext: 'Next: {step}', planYours: 'Waits for you: {step}', planStopped: 'Stopped at: {step}', inActivity: 'Show in the activity',
    tell: { label: 'Tell {agent} something', now: 'Interrupt and tell it now', nowHint: 'Its present step ends there', waits: 'It reads this after the present step', waitsOn: 'It reads this when it goes on', unread: 'It has not read this', takeBack: 'Take back', about: 'Files and runs' },
    keys: { turn: 'Activity or trace', back: 'Back to {area}', next: 'Next step', previous: 'Step before' },
    plan: { dropped: 'Taken out', change: 'Change the step "{step}"', up: 'Move up', down: 'Move down', out: 'Take out', back: 'Put back', addStep: 'Step', new: 'One more step', add: 'Add' },
  },
  de: {
    number: 'Lauf', agent: 'Agent', version: '{agent}, Version {n}', noLimit: '{cost}, keine Grenze gesetzt', limit: '{cost} von höchstens {limit}', continues: 'Setzt fort', goesOn: 'Geht weiter in', tried: 'Neu versucht in', inState: '{run}, {state}', begun: 'unter einer Minute', worked: 'Arbeitete', waits: 'Wartet auf dich', waitsDue: 'seit {time}, fällig {due}', waitsLate: 'seit {time}, fällig {due}, {late} zu spät', toDesk: 'Zurück zum Eingang',
    told: 'sagte', decide: 'Jetzt entscheiden', retry: 'Ab hier neu versuchen', files: 'Bisher geändert',
    unread: 'Dieser Lauf ließ sich nicht laden', missing: 'Einen Lauf {id} gibt es nicht',
    discard: '{n} geänderte Datei verwerfen | {n} geänderte Dateien verwerfen', discardTitle: '{n} geänderte Datei verwerfen? | {n} geänderte Dateien verwerfen?', discardText: 'Der Lauf endet, und seine Änderungen sind weg. Was er herausgefunden hat, bleibt hier stehen.',
    side: 'Anzeigen', activity: 'Verlauf', trace: 'Trace', copy: 'Link kopieren', copied: 'Link kopiert', passed: 'bestanden', failed: 'fehlgeschlagen', passedAll: '{n} bestanden', failedOf: '{failed} von {of} fehlgeschlagen', changedLines: 'Was er geändert hat', whole: 'Alles davon', asked: 'Gefragt', inChat: 'im Chat', cameBack: 'Antwort', showAll: 'Alle {n} Zeilen zeigen', lastSeen: 'zuletzt gesehen {time}', planAt: '{done} von {of} fertig', planNext: 'Danach: {step}', planYours: 'Wartet auf dich: {step}', planStopped: 'Angehalten bei: {step}', inActivity: 'Im Verlauf zeigen',
    tell: { label: '{agent} etwas sagen', now: 'Unterbrechen und jetzt sagen', nowHint: 'Der jetzige Schritt endet dort', waits: 'Er liest das nach dem jetzigen Schritt', waitsOn: 'Er liest das, wenn er weitermacht', unread: 'Das hat er nicht gelesen', takeBack: 'Zurücknehmen', about: 'Dateien und Läufe' },
    keys: { turn: 'Verlauf oder Trace', back: 'Zurück: {area}', next: 'Nächster Schritt', previous: 'Schritt davor' },
    plan: { dropped: 'Herausgenommen', change: 'Schritt „{step}“ ändern', up: 'Nach oben', down: 'Nach unten', out: 'Herausnehmen', back: 'Wieder aufnehmen', addStep: 'Schritt', new: 'Noch ein Schritt', add: 'Hinzufügen' },
  },
}
