// One entry, wherever it opens: who made it from what, how it is corrected, and what was asked about it.
const en = {
  by: '{date}, posted by {person}', taken: 'Taken over on {date}', withTax: '{source}, with VAT', title: 'Entry',
  balances: 'Balances taken over', monthly: 'Monthly total', payroll: 'Payroll {month}', depreciation: 'Depreciation {month}',
  paper: 'The document',
  isFiled: '{month} is filed. This entry stays as it is and can only be reversed.',
  reversed: 'Reversed on {date}', reverses: 'Takes back the entry of {date}', corrects: 'Replaces the entry of {date}', show: 'Show it',
  before: 'What stood here until {date}, {time}',
  invoice: 'The invoice decides this entry. To change it, cancel the invoice and write a new one.', toInvoice: 'Open the invoice', toBill: 'Open the bill',
  line: 'This entry came with a bank line and is changed there.', toLine: 'Open the bank line',
  total: 'This is a monthly total. The documents behind it are in the previous software.',
  change: 'Change the entry', reverse: 'Reverse the entry', split: 'Split the entry',
  form: {
    change: 'What stands against {amount}?', right: 'Write the right one at once', account: 'Account', tax: 'Tax', amount: 'Amount with tax', add: 'Add an account', remove: 'Take {account} away', part: 'Account {n}',
    open: 'Still open', save: 'Change the entry', rest: 'Rest',
    goesOn: 'It goes on where you left it.', startOver: 'Start over',
    answers: '{person} gets this as the answer.', answer: 'Split: {parts}.', answerOne: 'It is on {account} now.', answerPart: '{amount} on {account}',
    reverseText: 'Today, a mirrored entry takes this one back. Both stay in the books, and {month} gets a corrected return if VAT is concerned.', reverse: 'Reverse the entry', reverseWrite: 'Reverse it and write the right one',
  },
  notes: { title: 'Questions', reply: 'Answer {person}', ask: 'Ask {person}', who: 'Who may know?', text: 'Question', answer: 'Answer', send: 'Send', open: 'Ask about it', waiting: 'Waits for {person}' },
  done: { changed: 'Changed: {what}', reversed: 'Reversed: {what}', said: 'Sent to {person}' },
}

const de: typeof en = {
  by: '{date}, gebucht von {person}', taken: 'Übernommen am {date}', withTax: '{source}, mit Umsatzsteuer', title: 'Buchung',
  balances: 'Übernommene Salden', monthly: 'Monatssumme', payroll: 'Löhne und Gehälter {month}', depreciation: 'Abschreibungen {month}',
  paper: 'Der Beleg',
  isFiled: 'Der {month} ist übermittelt. Diese Buchung bleibt, wie sie ist, und lässt sich nur stornieren.',
  reversed: 'Storniert am {date}', reverses: 'Storniert die Buchung vom {date}', corrects: 'Ersetzt die Buchung vom {date}', show: 'Zeigen',
  before: 'Was hier bis {date}, {time} stand',
  invoice: 'Diese Buchung folgt aus der Rechnung. Um sie zu ändern, storniere die Rechnung und schreib eine neue.', toInvoice: 'Rechnung öffnen', toBill: 'Beleg öffnen',
  line: 'Diese Buchung kam mit einem Bankumsatz und wird dort geändert.', toLine: 'Bankumsatz öffnen',
  total: 'Das ist eine Monatssumme. Die Belege dazu liegen im Vorsystem.',
  change: 'Buchung ändern', reverse: 'Buchung stornieren', split: 'Buchung aufteilen',
  form: {
    change: 'Was steht gegen {amount}?', right: 'Gleich richtig buchen', account: 'Konto', tax: 'Steuer', amount: 'Betrag mit Steuer', add: 'Konto hinzufügen', remove: '{account} entfernen', part: 'Konto {n}',
    open: 'Noch offen', save: 'Buchung ändern', rest: 'Rest',
    goesOn: 'Es geht weiter, wo du aufgehört hast.', startOver: 'Neu beginnen',
    answers: '{person} bekommt das als Antwort.', answer: 'Aufgeteilt: {parts}.', answerOne: 'Es steht jetzt auf {account}.', answerPart: '{amount} auf {account}',
    reverseText: 'Eine Gegenbuchung von heute nimmt diese zurück. Beide bleiben in den Büchern, und der {month} bekommt eine berichtigte Voranmeldung, wenn Steuer betroffen ist.', reverse: 'Buchung stornieren', reverseWrite: 'Stornieren und richtig buchen',
  },
  notes: { title: 'Fragen', reply: '{person} antworten', ask: '{person} fragen', who: 'Wer weiß es?', text: 'Frage', answer: 'Antwort', send: 'Senden', open: 'Dazu fragen', waiting: 'Wartet auf {person}' },
  done: { changed: 'Geändert: {what}', reversed: 'Storniert: {what}', said: 'An {person} gesendet' },
}

export const entry = { en, de }
