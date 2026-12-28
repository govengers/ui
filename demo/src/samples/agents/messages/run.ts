// One run.
export const run = {
  en: {
    agent: 'Agent', version: '{agent}, version {n}', noLimit: '{cost}, no limit set', limit: '{cost} of {limit} at most', continues: 'Goes on from', worked: 'Worked for', toDesk: 'Back to the Desk',
    told: 'said', decide: 'Decide now', retry: 'Try from here', files: 'Changed so far',
    failed: 'This run could not be read', missing: 'There is no run {id}',
    discard: 'Discard {n} changed file | Discard {n} changed files', discardTitle: 'Discard {n} changed file? | Discard {n} changed files?', discardText: 'The run ends, and what it changed is gone. What it found out stays here.',
    tell: { label: 'Tell it something', placeholder: 'Leave the vouchers for tomorrow', after: 'Tell it after this step', now: 'Interrupt and tell it now', waits: 'It reads this after the present step', takeBack: 'Take back' },
    plan: { done: 'Done', doing: 'Doing it', open: 'Not begun', dropped: 'Taken out', change: 'Change the step "{step}"', up: 'Move up', down: 'Move down', out: 'Take out', back: 'Put back', addStep: 'Step', new: 'One more step', add: 'Add' },
  },
  de: {
    agent: 'Agent', version: '{agent}, Version {n}', noLimit: '{cost}, keine Grenze gesetzt', limit: '{cost} von höchstens {limit}', continues: 'Setzt fort', worked: 'Arbeitete', toDesk: 'Zurück zum Tisch',
    told: 'sagte', decide: 'Jetzt entscheiden', retry: 'Ab hier neu versuchen', files: 'Bisher geändert',
    failed: 'Dieser Lauf ließ sich nicht laden', missing: 'Einen Lauf {id} gibt es nicht',
    discard: '{n} geänderte Datei verwerfen | {n} geänderte Dateien verwerfen', discardTitle: '{n} geänderte Datei verwerfen? | {n} geänderte Dateien verwerfen?', discardText: 'Der Lauf endet, und seine Änderungen sind weg. Was er herausgefunden hat, bleibt hier stehen.',
    tell: { label: 'Sag ihm etwas', placeholder: 'Lass die Gutscheine für morgen', after: 'Nach diesem Schritt sagen', now: 'Unterbrechen und jetzt sagen', waits: 'Er liest das nach dem jetzigen Schritt', takeBack: 'Zurücknehmen' },
    plan: { done: 'Fertig', doing: 'In Arbeit', open: 'Nicht begonnen', dropped: 'Herausgenommen', change: 'Schritt „{step}“ ändern', up: 'Nach oben', down: 'Nach unten', out: 'Herausnehmen', back: 'Wieder aufnehmen', addStep: 'Schritt', new: 'Noch ein Schritt', add: 'Hinzufügen' },
  },
}
