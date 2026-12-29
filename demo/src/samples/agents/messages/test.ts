// Tests: the sets of cases, the answer of a test, one case, and what repairs it.
export const test = {
  en: {
    case: 'Case', failed: 'The tests could not be read.', missing: 'There is no such set of cases.', toList: 'All tests', stop: 'Stop the test',
    about: { live: '{agent}, version {n}', draft: '{agent}, draft {n} against live version {live}', published: '{agent}, version {n} against version {live}' },
    run: { live: 'Test version {n}, {cost}', now: 'Test, {cost}', again: 'Test again, {cost}', draft: 'Test draft {n}, {cost}' },
    verdict: {
      live: 'Version {version} gets {right} of {of} right.', running: 'Testing: {done} of {of}', stopped: 'Stopped after {done} of {of} cases.', partial: '{done} of {of} cases are tested.', better: 'Better, and nothing is newly wrong.', mixed: 'Better overall, but {n} case is newly wrong. | Better overall, but {n} cases are newly wrong.',
      worse: 'Not better, and {n} case is newly wrong. | Not better, and {n} cases are newly wrong.', same: 'It answers like the live version.', published: 'Version {n} is live.',
    },
    stoppedText: 'That is not enough to say whether the draft is better.', missed: 'The model gave no answer to {n} case in time. | The model gave no answer to {n} cases in time.',
    real: {
      alone: 'Of the {of} refunds it asked about at {time}, it would have paid {n} alone, {amount}. | Of the {of} refunds it asked about at {time}, it would have paid {n} alone, {amount}.', wrong: '{guests} is among them, who travelled later. | {guests} are among them, who travelled later.',
      left: '{guests} is left out and reported. | {guests} are left out and reported.', asks: 'It asks about {guests}. | It asks about {guests}.',
    },
    old: 'The draft has changed since this test.', new: '{n} case is new since then. The next test counts it. | {n} cases are new since then. The next test counts them.', only: { wrong: 'Wrong', same: 'Right' }, asked: 'asks', alone: 'alone', nobody: { section: 'Names a person', released: 'Asks a person' }, section: { manual: 'Manual, {n}', terms: 'Terms, {n}' },
    score: { caption: 'Both versions beside each other', right: 'Right answers', asks: 'Asks a person', seconds: 'Time for a case', cost: 'Cost of this test', unit: '{n} s', better: 'better', worse: 'worse' },
    repair: { both: 'In both cases draft {version} paid before it looked for later bookings.', why: 'Draft {version} paid before it looked for later bookings. | In all {n} cases draft {version} paid before it looked for later bookings.', add: 'One more line in its instructions:', go: 'Add and test, {cost}' },
    cases: { n: 'No.', case: 'Case', right: 'Right answer', given: 'It answers', caption: 'Cases that need a look', none: 'All cases are right.', noneOf: 'No case is in this group.', out: '{n} case left out | {n} cases left out', back: 'Count it again', from: 'Kept from' },
    step: {
      readBooking: 'Read the booking', lookLater: 'Looked for later bookings', workOut: 'Worked out the amount', pay: 'Paid {amount}', nothing: 'Paid nothing back', ask: 'Asked a person', readInvoice: 'Read the invoice', compare: 'Compared it with the order', release: 'Released {amount}', search: 'Searched both books', answer: 'Answered from {amount}', refer: 'Named the person who knows',
    },
    late: 'too late', correct: { open: 'Correct the right answer', label: 'The right answer', save: 'Correct it' }, out: { open: 'Leave out', label: 'Why does this case not count?', save: 'Leave it out' },
    keys: { next: 'Next case', previous: 'Previous case', worse: 'Next case that is newly wrong', close: 'Close the case' },
    list: { lead: 'Cases from real work, each with the answer that is right.', set: 'Cases', cases: 'Every case', right: 'Right', tested: 'Last test', caption: 'Sets of cases', version: 'Version\u00a0{n}, {time}', draft: 'Draft\u00a0{n}, {time}' },
    before: { title: 'Earlier tests', tested: 'Tested', at: 'Started' },
    wrong: '{n} case is still answered wrong | {n} cases are still answered wrong',
    without: { title: '{n} agent has no cases | {n} agents have no cases', text: 'What is changed there goes live without a test.' },
    empty: { title: 'No tests yet', text: 'Cases come from what your agents have done. Create an agent first.' },
  },
  de: {
    case: 'Fall', failed: 'Die Tests konnten nicht gelesen werden.', missing: 'Diese Fälle gibt es nicht.', toList: 'Alle Tests', stop: 'Test anhalten',
    about: { live: '{agent}, Version {n}', draft: '{agent}, Entwurf {n} gegen die Version {live}, die live ist', published: '{agent}, Version {n} gegen Version {live}' },
    run: { live: 'Version {n} testen, {cost}', now: 'Testen, {cost}', again: 'Noch einmal testen, {cost}', draft: 'Entwurf {n} testen, {cost}' },
    verdict: {
      live: 'Version {version} hat {right} von {of} richtig.', running: 'Test läuft: {done} von {of}', stopped: 'Nach {done} von {of} Fällen angehalten.', partial: '{done} von {of} Fällen sind getestet.', better: 'Besser, und nichts ist neu falsch.', mixed: 'Insgesamt besser, aber {n} Fall ist neu falsch. | Insgesamt besser, aber {n} Fälle sind neu falsch.',
      worse: 'Nicht besser, und {n} Fall ist neu falsch. | Nicht besser, und {n} Fälle sind neu falsch.', same: 'Er antwortet wie die Version, die live ist.', published: 'Version {n} ist live.',
    },
    stoppedText: 'Das reicht nicht, um zu sagen, ob der Entwurf besser ist.', missed: 'Auf {n} Fall hat das Modell nicht rechtzeitig geantwortet. | Auf {n} Fälle hat das Modell nicht rechtzeitig geantwortet.',
    real: {
      alone: 'Von den {of} Erstattungen, nach denen er um {time} gefragt hat, hätte er {n} allein gezahlt, {amount}. | Von den {of} Erstattungen, nach denen er um {time} gefragt hat, hätte er {n} allein gezahlt, {amount}.', wrong: 'Darunter {guests}, der später gefahren ist. | Darunter {guests}, die später gefahren sind.',
      left: '{guests} bleibt draußen und wird gemeldet. | {guests} bleiben draußen und werden gemeldet.', asks: 'Nach {guests} fragt er. | Nach {guests} fragt er.',
    },
    old: 'Der Entwurf wurde seit diesem Test geändert.', new: '{n} Fall ist seitdem neu. Der nächste Test zählt ihn. | {n} Fälle sind seitdem neu. Der nächste Test zählt sie.', only: { wrong: 'Falsch', same: 'Richtig' }, asked: 'fragt', alone: 'allein', nobody: { section: 'Nennt einen Menschen', released: 'Fragt einen Menschen' }, section: { manual: 'Handbuch, {n}', terms: 'Bedingungen, {n}' },
    score: { caption: 'Beide Versionen nebeneinander', right: 'Richtige Antworten', asks: 'Fragt einen Menschen', seconds: 'Zeit für einen Fall', cost: 'Kosten dieses Tests', unit: '{n} s', better: 'besser', worse: 'schlechter' },
    repair: { both: 'In beiden Fällen hat Entwurf {version} gezahlt, bevor er nach späteren Buchungen gesucht hat.', why: 'Entwurf {version} hat gezahlt, bevor er nach späteren Buchungen gesucht hat. | In allen {n} Fällen hat Entwurf {version} gezahlt, bevor er nach späteren Buchungen gesucht hat.', add: 'Eine Zeile mehr in seinen Anweisungen:', go: 'Einfügen und testen, {cost}' },
    cases: { n: 'Nr.', case: 'Fall', right: 'Richtige Antwort', given: 'Er antwortet', caption: 'Fälle, die man ansehen muss', none: 'Alle Fälle sind richtig.', noneOf: 'In dieser Gruppe ist kein Fall.', out: '{n} Fall ausgelassen | {n} Fälle ausgelassen', back: 'Wieder zählen', from: 'Aufgenommen aus' },
    step: {
      readBooking: 'Buchung gelesen', lookLater: 'Nach späteren Buchungen gesucht', workOut: 'Betrag berechnet', pay: '{amount} gezahlt', nothing: 'Nichts erstattet', ask: 'Einen Menschen gefragt', readInvoice: 'Rechnung gelesen', compare: 'Mit der Bestellung verglichen', release: '{amount} freigegeben', search: 'In beiden Büchern gesucht', answer: 'Geantwortet nach {amount}', refer: 'Den Menschen genannt, der es weiß',
    },
    late: 'zu spät', correct: { open: 'Richtige Antwort berichtigen', label: 'Die richtige Antwort', save: 'Berichtigen' }, out: { open: 'Auslassen', label: 'Warum zählt dieser Fall nicht?', save: 'Auslassen' },
    keys: { next: 'Nächster Fall', previous: 'Voriger Fall', worse: 'Nächster Fall, der neu falsch ist', close: 'Fall schließen' },
    list: { lead: 'Fälle aus der echten Arbeit, jeder mit der richtigen Antwort.', set: 'Fälle', cases: 'Jeder Fall', right: 'Richtig', tested: 'Letzter Test', caption: 'Sammlungen von Fällen', version: 'Version\u00a0{n}, {time}', draft: 'Entwurf\u00a0{n}, {time}' },
    before: { title: 'Frühere Tests', tested: 'Getestet', at: 'Begonnen' },
    wrong: '{n} Fall wird noch falsch beantwortet | {n} Fälle werden noch falsch beantwortet',
    without: { title: '{n} Agent hat keine Fälle | {n} Agenten haben keine Fälle', text: 'Was dort geändert wird, geht ohne Test live.' },
    empty: { title: 'Noch keine Tests', text: 'Fälle kommen aus dem, was deine Agenten getan haben. Lege zuerst einen Agenten an.' },
  },
}
