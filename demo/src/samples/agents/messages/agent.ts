// One agent: its rights, its text, its limits, its draft on the way to going live.
export const agent = {
  en: {
    one: 'Agent', keys: { next: 'Next agent', previous: 'Previous agent' }, failed: 'The agents could not be read.', missing: 'There is no such agent.', toList: 'All agents', version: 'Version {n}', liveSince: 'Version {n}, live since {date} by {name}', liveSinceOnly: 'Version {n}, live since {date}', notLive: 'Not live yet', nothingBefore: 'Nothing',
    draft: 'Draft {n}', paused: 'Paused', pausedBy: 'Paused by {name} on {date}. It starts nothing until somebody resumes it.', pause: 'Pause', resume: 'Resume', more: 'More about {agent}', ask: 'Ask it something', inFleet: 'Its day in the Fleet', itsCosts: 'What it costs',
    work: 'Their work in {month}', spent: '{cost} this month', changed: 'changed in the draft', save: 'Save', saved: 'The draft is saved as you type',
    tab: { tools: 'What it may do', text: 'Instructions', limits: 'Limits', runs: 'When it runs', history: 'History' },
    empty: { title: 'No agents yet', text: 'An agent begins with a job: pay back guests, match invoices, answer from the manuals. It may do nothing until you allow it.' },
    create: {
      open: 'New agent', title: 'New agent', name: 'Name', nameHint: 'That of a job, such as Crew planner.', job: 'What does it do?', jobHint: 'One sentence. It is the first line of its instructions.', tools: 'What it works with', toolsHint: 'Everything stands on Never at first.', save: 'Create the agent',
      kit: { guests: 'Guests and bookings', freight: 'Freight', office: 'Orders and papers' },
    },
    mode: { alone: 'Alone', asks: 'Asks', never: 'Never' },
    rule: { alone: 'Alone', asks: 'Asks every time', never: 'Never', upTo: 'Alone up to {amount}, asks above', any: 'Alone, any amount' },
    tool: {
      what: 'Tool', month: 'In {month}', used: 'Used once | Used {n} times', unused: 'Never used', asked: 'Asked once | Asked {n} times', approved: 'approved', changed: 'changed', declined: 'declined', answers: 'What people answered to {tool}',
      aloneTo: 'Alone up to', above: 'and asks above that', upTo: '{tool} alone up to', any: 'any amount', was: 'Live: {rule}', new: 'New in this draft', back: 'Put back',
    },
    replay: {
      pending: 'Of the {of} refunds it asks you about now, {n} would have gone out alone. | Of the {of} refunds it asks you about now, {n} would have gone out alone.', over: 'Of the {of} refunds it asked about at {time}, {n} would have gone out alone. | Of the {of} refunds it asked about at {time}, {n} would have gone out alone.',
      asks: 'It would still ask about {guest}, {amount}. | It would still ask about {n}, the largest is {guest}, {amount}.',
    },
    remark: {
      title: 'Text and rights disagree', mark: 'text and rights disagree', never: 'Line {line} of the instructions speaks of it, but "{tool}" is on Never.', asks: 'Line {line} says without asking, but "{tool}" is on Asks.', amount: 'Line {line} says up to {says}, "{tool}" says {upTo}.',
      to: { text: 'To the text', tools: 'To the switch' },
    },
    text: { reads: 'What it can read', against: 'Different from version {n}' },
    model: { title: 'Model', Large: 'Large', Small: 'Small', now: '{cost} this month', instead: 'The same work for {cost}', hint: 'The small one is quicker and makes more mistakes. The test shows which.' },
    limit: {
      lead: 'A limit counts at once, for runs that are at work too, and needs no test. A run stops before a step that would go over it, or right after one that got dearer than thought. It keeps what it has done and asks you.', none: 'No limit', remove: 'Remove the limit', set: 'Set {value}', perRun: 'Cost of a run', minutes: 'Length of a run', sameStep: 'The same step in a run', budget: 'Budget of a month', spent: 'Spent this month',
      timesValue: 'once | {n} times', unit: { minutes: 'min', sameStep: 'times' }, noRuns: 'It has not run this month.',
      stops: 'Would have stopped {n} of its {of} runs this month: | Would have stopped {n} of its {of} runs this month, first of all',
      most: { perRun: 'The dearest of its {of} runs this month cost {value}.', minutes: 'The longest of its {of} runs this month took {value}.', sameStep: 'One of its {of} runs this month did the same step {value}.', once: 'None of its {of} runs this month did a step twice.' },
      pace: 'At this pace {cost} by {day}.', reached: 'At this pace it is used up on {day}, and the month ends at {cost}.', used: 'It was used up on {day}. At this pace the month ends at {cost}.',
    },
    runs: { change: 'Change', never: 'It runs only when somebody gives it a task.', last: 'The last {n} of {of} runs this month', caption: 'Last runs of {agent}', run: 'Run', result: 'What came of it', started: 'Started', cost: 'Cost' },
    history: { version: 'put version {n} live', live: 'live now', compare: 'Different from version {n}', restore: 'Take as a draft', instead: 'Take instead of draft {n}', approved: 'approved {object}', declined: 'declined {object}', answered: 'answered {object}', empty: 'Nothing has happened to it yet.' },
    draftBar: {
      title: 'Draft {version}: {n} change | Draft {version}: {n} changes', untested: 'Not live. Test it first.', changed: 'Changed since the test at {time}.', running: 'The test is running.', tested: 'Tested at {time}, {n} of {of} right.', free: 'Not live. There are no cases to test it with.',
      see: 'See the changes', discard: 'Discard', remove: 'Delete the agent', more: 'More about the draft', test: 'Test the draft, {cost}', toTest: 'See the test',
    },
    publish: { open: 'Publish version {n}', title: 'Publish version {n} of {name}?', text: 'From the next run on it works like this. Runs that are at work end with the version they began with.', first: 'It then works for the first time.', worse: 'This case is newly wrong: | These {n} cases are newly wrong:', missed: 'This case got no answer: | These {n} cases got no answer:', fresh: 'This case has not been tested yet: | These {n} cases have not been tested yet:', reason: 'Why does it go live all the same?' },
  },
  de: {
    one: 'Agent', keys: { next: 'Nächster Agent', previous: 'Voriger Agent' }, failed: 'Die Agenten konnten nicht gelesen werden.', missing: 'Diesen Agenten gibt es nicht.', toList: 'Alle Agenten', version: 'Version {n}', liveSince: 'Version {n}, live seit {date} durch {name}', liveSinceOnly: 'Version {n}, live seit {date}', notLive: 'Noch nicht live', nothingBefore: 'Nichts',
    draft: 'Entwurf {n}', paused: 'Pausiert', pausedBy: 'Pausiert von {name} am {date}. Er beginnt nichts, bis ihn jemand weiterlaufen lässt.', pause: 'Pausieren', resume: 'Fortsetzen', more: 'Mehr zu {agent}', ask: 'Etwas fragen', inFleet: 'Sein Tag im Einsatzplan', itsCosts: 'Was er kostet',
    work: 'Ihre Arbeit im {month}', spent: '{cost} in diesem Monat', changed: 'im Entwurf geändert', save: 'Speichern', saved: 'Der Entwurf wird beim Tippen gespeichert',
    tab: { tools: 'Was er darf', text: 'Anweisungen', limits: 'Grenzen', runs: 'Wann er läuft', history: 'Verlauf' },
    empty: { title: 'Noch keine Agenten', text: 'Ein Agent beginnt mit einer Aufgabe: Gästen Geld erstatten, Rechnungen abgleichen, aus den Handbüchern antworten. Er darf nichts, bis du es erlaubst.' },
    create: {
      open: 'Neuer Agent', title: 'Neuer Agent', name: 'Name', nameHint: 'Der eines Berufs, etwa Crewplaner.', job: 'Was tut er?', jobHint: 'Ein Satz. Er wird die erste Zeile seiner Anweisungen.', tools: 'Womit er arbeitet', toolsHint: 'Zuerst steht alles auf „Nie“.', save: 'Agent anlegen',
      kit: { guests: 'Gäste und Buchungen', freight: 'Fracht', office: 'Bestellungen und Papiere' },
    },
    mode: { alone: 'Allein', asks: 'Fragt', never: 'Nie' },
    rule: { alone: 'Allein', asks: 'Fragt jedes Mal', never: 'Nie', upTo: 'Allein bis {amount}, fragt darüber', any: 'Allein, jeder Betrag' },
    tool: {
      what: 'Werkzeug', month: 'Im {month}', used: 'Einmal benutzt | {n}-mal benutzt', unused: 'Nie benutzt', asked: 'Einmal gefragt | {n}-mal gefragt', approved: 'genehmigt', changed: 'geändert', declined: 'abgelehnt', answers: 'Was Menschen auf {tool} geantwortet haben',
      aloneTo: 'Allein bis', above: 'und fragt darüber', upTo: '{tool} allein bis', any: 'jeder Betrag', was: 'Live: {rule}', new: 'Neu in diesem Entwurf', back: 'Zurücksetzen',
    },
    replay: {
      pending: 'Von den {of} Erstattungen, nach denen er gerade fragt, wäre {n} allein ausgezahlt worden. | Von den {of} Erstattungen, nach denen er gerade fragt, wären {n} allein ausgezahlt worden.', over: 'Von den {of} Erstattungen, nach denen er um {time} gefragt hat, wäre {n} allein ausgezahlt worden. | Von den {of} Erstattungen, nach denen er um {time} gefragt hat, wären {n} allein ausgezahlt worden.',
      asks: 'Gefragt hätte er noch nach {guest}, {amount}. | Gefragt hätte er noch nach {n}, die größte ist {guest}, {amount}.',
    },
    remark: {
      title: 'Text und Rechte widersprechen sich', mark: 'Text und Rechte widersprechen sich', never: 'Zeile {line} der Anweisungen spricht davon, aber „{tool}“ steht auf „Nie“.', asks: 'Zeile {line} sagt „ohne zu fragen“, aber „{tool}“ steht auf „Fragt“.', amount: 'Zeile {line} sagt bis {says}, „{tool}“ sagt {upTo}.',
      to: { text: 'Zum Text', tools: 'Zum Schalter' },
    },
    text: { reads: 'Was er lesen kann', against: 'Anders als Version {n}' },
    model: { title: 'Modell', Large: 'Groß', Small: 'Klein', now: '{cost} in diesem Monat', instead: 'Dieselbe Arbeit für {cost}', hint: 'Das kleine ist schneller und macht mehr Fehler. Der Test zeigt, welche.' },
    limit: {
      lead: 'Eine Grenze gilt sofort, auch für Läufe, die gerade arbeiten, und braucht keinen Test. Ein Lauf hält vor einem Schritt an, der darüber ginge, oder gleich nach einem, der teurer wurde als gedacht. Er behält, was er getan hat, und fragt dich.', none: 'Keine Grenze', remove: 'Grenze entfernen', set: '{value} setzen', perRun: 'Kosten eines Laufs', minutes: 'Dauer eines Laufs', sameStep: 'Derselbe Schritt in einem Lauf', budget: 'Budget im Monat', spent: 'In diesem Monat ausgegeben',
      timesValue: 'einmal | {n}-mal', unit: { minutes: 'min', sameStep: 'mal' }, noRuns: 'Er ist in diesem Monat nicht gelaufen.',
      stops: 'Hätte {n} seiner {of} Läufe in diesem Monat angehalten: | Hätte {n} seiner {of} Läufe in diesem Monat angehalten, allen voran',
      most: { perRun: 'Der teuerste seiner {of} Läufe in diesem Monat hat {value} gekostet.', minutes: 'Der längste seiner {of} Läufe in diesem Monat hat {value} gedauert.', sameStep: 'Einer seiner {of} Läufe in diesem Monat hat denselben Schritt {value} getan.', once: 'Keiner seiner {of} Läufe in diesem Monat hat einen Schritt zweimal getan.' },
      pace: 'In diesem Tempo {cost} bis zum {day}.', reached: 'In diesem Tempo ist es am {day} aufgebraucht, und der Monat endet bei {cost}.', used: 'Es war am {day} aufgebraucht. In diesem Tempo endet der Monat bei {cost}.',
    },
    runs: { change: 'Ändern', never: 'Er läuft nur, wenn ihm jemand eine Aufgabe gibt.', last: 'Die letzten {n} von {of} Läufen in diesem Monat', caption: 'Letzte Läufe von {agent}', run: 'Lauf', result: 'Was herauskam', started: 'Begonnen', cost: 'Kosten' },
    history: { version: 'hat Version {n} live gestellt', live: 'jetzt live', compare: 'Anders als Version {n}', restore: 'Als Entwurf nehmen', instead: 'Statt Entwurf {n} nehmen', approved: 'hat genehmigt: {object}', declined: 'hat abgelehnt: {object}', answered: 'hat beantwortet: {object}', empty: 'Mit ihm ist noch nichts geschehen.' },
    draftBar: {
      title: 'Entwurf {version}: {n} Änderung | Entwurf {version}: {n} Änderungen', untested: 'Nicht live. Teste ihn zuerst.', changed: 'Geändert seit dem Test um {time}.', running: 'Der Test läuft.', tested: 'Um {time} getestet, {n} von {of} richtig.', free: 'Nicht live. Es gibt keine Fälle zum Testen.',
      see: 'Änderungen ansehen', discard: 'Verwerfen', remove: 'Agent löschen', more: 'Mehr zum Entwurf', test: 'Entwurf testen, {cost}', toTest: 'Zum Test',
    },
    publish: { open: 'Version {n} veröffentlichen', title: 'Version {n} von {name} veröffentlichen?', text: 'Ab dem nächsten Lauf arbeitet er so. Läufe, die gerade arbeiten, enden mit der Version, mit der sie begonnen haben.', first: 'Er arbeitet dann zum ersten Mal.', worse: 'Dieser Fall ist neu falsch: | Diese {n} Fälle sind neu falsch:', missed: 'Auf diesen Fall kam keine Antwort: | Auf diese {n} Fälle kam keine Antwort:', fresh: 'Dieser Fall ist noch nicht getestet: | Diese {n} Fälle sind noch nicht getestet:', reason: 'Warum geht er trotzdem live?' },
  },
}
