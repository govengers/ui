// The Bills views: the documents to check, all of them, and what about a document needs a look.
import { bills, receipts } from '../seed'

/** What a document is about. In English it stands in the row; who types one in decides its words. */
const about = Object.fromEntries([...bills, ...receipts].map(({ id, text }) => [id, text]))

const en = {
  title: 'Bills',
  tabs: { label: 'Bills', check: 'To check', pay: 'To pay', all: 'All' },
  about,
  unit: { pack: 'per pack', tin: 'per tin', tonne: 'per tonne', book: 'per copy', seat: 'per seat', hour: 'per hour', month: 'per month', trip: 'per trip', flat: 'flat' },
  came: { mail: 'by mail on {date}', scan: 'scanned on {date}', upload: 'uploaded today', none: 'of {date}' },
  upload: {
    open: 'Upload a document', drop: 'Drop the bill to have it read', title: 'Reading {name}',
    step: { store: 'Storing the file', read: 'Reading number, dates and amounts', supplier: 'Looking for the supplier' },
    read: 'Read: {party}, {amount}', demo: 'This is a sample: your file stays in the browser and is not read.', dismiss: 'Take it off the list',
  },
  list: {
    label: 'Documents to check', returned: 'With Jonas',
    due: 'VAT return for {month}, due {day}',
    missing: '{n} document of {month} to check | {n} documents of {month} to check',
    lines: 'All documents are in, {n} bank line to place | All documents are in, {n} bank lines to place', complete: '{month} is complete, check the return', filed: 'The return is out',
    dueOn: 'due {day}', debitOn: 'debit {day}', receipt: 'paid',
  },
  look: {
    short: { copy: 'Second copy of {number}', price: 'Price up from {before} to {now}', noDue: 'No due date on it' },
    price: '{now} {unit}. The last bill, {number} of {date}, had {before}. That makes {more} on this one.',
    noDue: 'The paper names no day. {days} days are taken, as on the last bills.',
  },
  field: {
    no: 'Bill number', date: 'Date', due: 'Due', net: 'Net', vat: 'VAT {rate} %', total: 'Total', account: 'Account', rate: '{rate} %',
    was: 'The paper says {was}.', should: 'should be {should}', discount: '{percent} % less until {date}: {amount}',
    accountLast: 'As on the last bill of {date}', accountOther: 'The last bill of {date} went to {account}', accountFirst: 'The usual account of this supplier',
  },
  entry: 'Entry', entryLate: '{month} is filed. The entry carries today\'s date, {date}.',
  debit: 'The supplier collects it on {date}.',
  approve: 'Approve', approveNext: 'Approve and next', back: 'Return to Jonas', discard: 'Discard', more: 'More for this document',
  paper: { label: 'Page of {name}', taller: 'Whole page', shorter: 'Page and fields', failed: 'The document store did not answer.' },
  receipt: {
    line: 'Paid by the bank line of {date}, {party}, {amount}.', none: 'No bank line fits this receipt yet.', toBank: 'Show it on the bank page',
    place: 'Place it with the bank line', placeNext: 'Place with the bank line',
  },
  copy: {
    title: 'The same bill twice?', text: 'Number, date and amount are those of the bill that came {how}.', this: 'This one, {how}', other: 'The one before, {how}',
    otherState: 'It is {state}.', discard: 'Discard this copy', another: 'It is another bill',
  },
  returning: {
    title: 'Return it to Jonas', what: 'What should he find out?', send: 'Return it',
    noDue: 'There is no due date on it. When do they want the money?', price: 'They took {before} {unit} last time and {now} now. Did we agree to that?', none: '',
  },
  returned: { title: 'Jonas has it since {time}', takeBack: 'Check it myself' },
  done: {
    approved: 'Approved: {party}, {amount}', placed: 'Placed with its bank line: {party}, {amount}', returned: 'Returned to Jonas: {party}', takenBack: 'Back in the list: {party}',
    discarded: 'Discarded: {party}, {number}', kept: '{number} counts as a bill of its own', reopened: 'Back to checking: {party}, {number}',
  },
  clear: {
    title: 'Everything is checked.', pay: '{n} bill is ready to pay, {amount}. | {n} bills are ready to pay, {amount}.', nothing: 'No bill waits to be paid.', returned: 'Jonas still has {n}. | Jonas still has {n}.',
    toPay: 'Go to payments', toVat: 'Check the VAT return',
  },
  none: { title: 'No bills yet', text: 'Drop a PDF, a photo or an e-invoice anywhere on this page. It is read, and you check what was read.' },
  keys: { group: 'Bills', approve: 'Approve and go on' },
}

const de: typeof en = {
  title: 'Belege',
  tabs: { label: 'Belege', check: 'Zu prüfen', pay: 'Zu bezahlen', all: 'Alle' },
  about: {
    b01: 'Werkstattmiete November', b02: 'Ungestrichen 120 g, 18 Pakete', b03: 'Buchpapier 90 g, creme, 1,2 t', b04: 'Layoutsoftware, 5 Plätze, November', b05: 'Fadenheften, 1.200 Bücher',
    b06: 'Internet und Telefon, November', b07: 'Farbe Schwarz und Cyan, 10 Dosen', b08: '23 Fahrten, 01.11. bis 20.11.', b09: 'Strom, Abschlag November', b10: 'Laufende Buchführung, Oktober',
    b11: 'Feinkarton 350 g, 12 Pakete', b12: 'Klebebinden, 1.000 Bücher', b13: 'Werkstattmiete Dezember', b14: 'Farbe Magenta und Weiß, 12 Dosen', b15: 'Farbe Magenta und Weiß, 12 Dosen', b16: '19 Fahrten, 21.11. bis 04.12.',
    r1: 'Briefmarken', r2: 'Diesel, Lieferwagen', r3: 'Briefmarken und Archivkartons', r4: 'Bahn Kiel - Hamburg und zurück', r5: 'Diesel, Lieferwagen',
  },
  unit: { pack: 'je Paket', tin: 'je Dose', tonne: 'je Tonne', book: 'je Stück', seat: 'je Platz', hour: 'je Stunde', month: 'im Monat', trip: 'je Fahrt', flat: 'pauschal' },
  came: { mail: 'per Mail am {date}', scan: 'gescannt am {date}', upload: 'heute hochgeladen', none: 'vom {date}' },
  upload: {
    open: 'Beleg hochladen', drop: 'Loslassen, dann wird der Beleg gelesen', title: '{name} wird gelesen',
    step: { store: 'Die Datei wird abgelegt', read: 'Nummer, Daten und Beträge werden gelesen', supplier: 'Der Lieferant wird gesucht' },
    read: 'Gelesen: {party}, {amount}', demo: 'Das ist ein Beispiel: Deine Datei bleibt im Browser und wird nicht gelesen.', dismiss: 'Aus der Liste nehmen',
  },
  list: {
    label: 'Belege zu prüfen', returned: 'Bei Jonas',
    due: 'Voranmeldung {month}, fällig {day}',
    missing: '{n} Beleg vom {month} zu prüfen | {n} Belege vom {month} zu prüfen',
    lines: 'Alle Belege sind da, {n} Bankzeile ist offen | Alle Belege sind da, {n} Bankzeilen sind offen', complete: 'Der {month} ist vollständig, prüf die Voranmeldung', filed: 'Die Voranmeldung ist raus',
    dueOn: 'fällig {day}', debitOn: 'Einzug {day}', receipt: 'bezahlt',
  },
  look: {
    short: { copy: 'Zweite Kopie von {number}', price: 'Preis von {before} auf {now} gestiegen', noDue: 'Kein Fälligkeitstag darauf' },
    price: '{now} {unit}. Auf dem letzten Beleg, {number} vom {date}, waren es {before}. Das macht hier {more} aus.',
    noDue: 'Auf dem Papier steht kein Tag. Angenommen sind {days} Tage, wie auf den letzten Belegen.',
  },
  field: {
    no: 'Belegnummer', date: 'Datum', due: 'Fällig', net: 'Netto', vat: 'USt {rate} %', total: 'Summe', account: 'Konto', rate: '{rate} %',
    was: 'Auf dem Papier steht {was}.', should: 'müsste {should} sein', discount: '{percent} % weniger bis {date}: {amount}',
    accountLast: 'Wie auf dem letzten Beleg vom {date}', accountOther: 'Der letzte Beleg vom {date} ging auf {account}', accountFirst: 'Das übliche Konto dieses Lieferanten',
  },
  entry: 'Buchung', entryLate: '{month} ist übermittelt. Die Buchung trägt das Datum von heute, {date}.',
  debit: 'Der Lieferant bucht am {date} ab.',
  approve: 'Freigeben', approveNext: 'Freigeben und weiter', back: 'Zurück an Jonas', discard: 'Verwerfen', more: 'Mehr zu diesem Beleg',
  paper: { label: 'Seite von {name}', taller: 'Ganze Seite', shorter: 'Seite und Felder', failed: 'Die Belegablage hat nicht geantwortet.' },
  receipt: {
    line: 'Bezahlt mit der Bankzeile vom {date}, {party}, {amount}.', none: 'Zu diesem Beleg passt noch keine Bankzeile.', toBank: 'Auf der Bankseite zeigen',
    place: 'Der Bankzeile zuordnen', placeNext: 'Der Bankzeile zuordnen',
  },
  copy: {
    title: 'Zweimal derselbe Beleg?', text: 'Nummer, Datum und Betrag sind die des Belegs, der {how} kam.', this: 'Dieser, {how}', other: 'Der andere, {how}',
    otherState: 'Er ist {state}.', discard: 'Diese Kopie verwerfen', another: 'Es ist ein eigener Beleg',
  },
  returning: {
    title: 'Zurück an Jonas', what: 'Was soll er herausfinden?', send: 'Zurückgeben',
    noDue: 'Es steht kein Fälligkeitstag darauf. Bis wann wollen sie das Geld?', price: 'Letztes Mal waren es {before} {unit}, jetzt sind es {now}. War das so vereinbart?', none: '',
  },
  returned: { title: 'Jonas hat ihn seit {time}', takeBack: 'Selbst prüfen' },
  done: {
    approved: 'Freigegeben: {party}, {amount}', placed: 'Der Bankzeile zugeordnet: {party}, {amount}', returned: 'Zurück an Jonas: {party}', takenBack: 'Wieder in der Liste: {party}',
    discarded: 'Verworfen: {party}, {number}', kept: '{number} zählt als eigener Beleg', reopened: 'Wieder zu prüfen: {party}, {number}',
  },
  clear: {
    title: 'Alles ist geprüft.', pay: '{n} Beleg kann bezahlt werden, {amount}. | {n} Belege können bezahlt werden, {amount}.', nothing: 'Kein Beleg wartet auf eine Zahlung.', returned: 'Bei Jonas liegt noch {n}. | Bei Jonas liegen noch {n}.',
    toPay: 'Zu den Zahlungen', toVat: 'Voranmeldung prüfen',
  },
  none: { title: 'Noch keine Belege', text: 'Zieh ein PDF, ein Foto oder eine E-Rechnung irgendwo auf diese Seite. Sie wird gelesen, und du prüfst, was gelesen wurde.' },
  keys: { group: 'Belege', approve: 'Freigeben und weiter' },
}

export const billTexts = { en, de }
