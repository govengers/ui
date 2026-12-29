// Where the time and the money of a run went.
export const trace = {
  en: {
    title: 'Steps', step: 'Step', took: 'Took', times: '{n} times', count: '×{n}', order: 'Order', orders: { time: 'In time', longest: 'Longest', dearest: 'Dearest' }, find: 'Find a step', found: '{n} step | {n} steps', failures: '{n} failed | {n} failed', nextFailure: 'Next failed step', close: 'Close the step',
    repeated: 'It {name} {n} times. That is {cents} of {of}.', longest: 'It {name} for {took} of {of}.', failed: 'It failed at {time}, {name}.', passedLater: 'It went through at {time}.', stopped: 'Stopped', stoppedAt: 'Stopped at {done} of {of}', nothing: 'Nothing stands out: {took}, {cost}.', alone: 'It answered without looking anything up.', usual: 'Half of the runs of {agent} cost less than {cost}.',
    limited: 'From now on it stops when it does the same step more than {n} times.', limit: 'Limit repeated steps', changeLimit: 'Change the limit', limitTitle: 'Limit for {agent}', sameStep: 'The same step in one run, at most', sameStepHint: 'Then it stops and asks a person.', setLimit: 'Set the limit',
    effectNone: 'It would have changed no run of this month.', effectOne: 'This month it would have stopped {run} at {cents} instead of {of}.', effectMany: 'This month it would have stopped {n} runs and saved {cents}.',
    free: 'Nothing', share: '{cost}, {share} of the run', model: 'Model', models: { Large: 'Large', Small: 'Small' }, read: 'Tokens read', cached: 'Of them cached', written: 'Tokens written', gone: 'What it was asked and what came back is not kept of this run, only its times and sums.',
    often: 'Done', together: 'All together', each: 'On average', first: 'First at', last: 'Last at',
    keep: 'Keep as a test case', keepText: 'From now on every new version has to get it right.', keepTitle: 'What it is about', right: 'The right amount', rightHint: 'What it should have paid back.', keepSave: 'Keep the case',
  },
  de: {
    title: 'Schritte', step: 'Schritt', took: 'Dauer', times: '{n}-mal', count: '×{n}', order: 'Reihenfolge', orders: { time: 'Zeitlich', longest: 'Längste', dearest: 'Teuerste' }, find: 'Schritt finden', found: '{n} Schritt | {n} Schritte', failures: '{n} fehlgeschlagen | {n} fehlgeschlagen', nextFailure: 'Nächster Fehlschlag', close: 'Schritt schließen',
    repeated: '„{name}“, {n}-mal. Das sind {cents} von {of}.', longest: '„{name}“ dauerte {took} von {of}.', failed: '„{name}“ schlug um {time} fehl.', passedLater: 'Um {time} ging es durch.', stopped: 'Angehalten', stoppedAt: 'Angehalten bei {done} von {of}', nothing: 'Nichts fällt auf: {took}, {cost}.', alone: 'Er hat geantwortet, ohne etwas nachzusehen.', usual: 'Die Hälfte der Läufe von {agent} kostet weniger als {cost}.',
    limited: 'Ab jetzt hält er an, wenn er denselben Schritt mehr als {n}-mal tut.', limit: 'Wiederholte Schritte begrenzen', changeLimit: 'Grenze ändern', limitTitle: 'Grenze für {agent}', sameStep: 'Derselbe Schritt in einem Lauf, höchstens', sameStepHint: 'Dann hält er an und fragt einen Menschen.', setLimit: 'Grenze setzen',
    effectNone: 'In diesem Monat hätte sie keinen Lauf geändert.', effectOne: 'In diesem Monat hätte sie {run} bei {cents} angehalten statt bei {of}.', effectMany: 'In diesem Monat hätte sie {n} Läufe angehalten und {cents} gespart.',
    free: 'Nichts', share: '{cost}, {share} des Laufs', model: 'Modell', models: { Large: 'Groß', Small: 'Klein' }, read: 'Tokens gelesen', cached: 'Davon zwischengespeichert', written: 'Tokens geschrieben', gone: 'Was er gefragt wurde und was zurückkam, ist von diesem Lauf nicht aufgehoben, nur Zeiten und Summen.',
    often: 'Getan', together: 'Zusammen', each: 'Im Schnitt', first: 'Zuerst um', last: 'Zuletzt um',
    keep: 'Als Testfall aufnehmen', keepText: 'Ab jetzt muss jede neue Version ihn richtig lösen.', keepTitle: 'Worum es geht', right: 'Der richtige Betrag', rightHint: 'Was er hätte zurückzahlen sollen.', keepSave: 'Fall aufnehmen',
  },
}
