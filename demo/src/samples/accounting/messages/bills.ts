// The Bills views: the documents to check, all of them, and what about a document needs a look.
import { bills, receipts } from '../seed'

/** What a document is about. In English it stands in the row; `upload` is what the sample makes of any file. */
const about: Record<string, string> = { ...Object.fromEntries([...bills, ...receipts].map(({ id, text }) => [id, text])), upload: 'Electricity, December' }

const en = {
  title: 'Bills',
  tabs: { label: 'Bills', check: 'To check', pay: 'To pay', all: 'All' },
  about,
  unit: { pack: 'per pack', tin: 'per tin', tonne: 'per tonne', book: 'per copy', seat: 'per seat', hour: 'per hour', month: 'per month', trip: 'per trip', flat: 'flat' },
  came: { mail: 'by mail on {date}', scan: 'scanned on {date}', upload: 'uploaded today', none: 'of {date}' },
  arrived: { mail: 'by mail, {date}', scan: 'scanned, {date}', upload: 'uploaded, {date}', none: '{date}' },
  upload: {
    open: 'Upload a document', drop: 'Drop the bill to have it read', title: 'Reading {name}',
    step: { store: 'Storing the file', read: 'Reading number, dates and amounts', supplier: 'Looking for the supplier' },
    read: 'Read: {party}, {amount}', demo: 'This is a sample: your file stays in the browser and is not read.', dismiss: 'Take it off the list',
  },
  list: {
    label: 'Documents to check', returned: 'With Jonas',
    due: 'VAT for {month}, due {day}',
    missing: '{n} document of {month} to check | {n} documents of {month} to check',
    lines: 'All documents are in, {n} bank line to place | All documents are in, {n} bank lines to place', complete: '{month} is complete, check the return', filed: 'The return is out',
    dueOn: 'due {day}', debitOn: 'debit {day}', receipt: 'paid',
  },
  look: {
    short: { copy: 'Second copy of {number}', price: 'Price up by {percent} %', noDue: 'No due date on it' },
    price: '{now} {unit}. The last bill, {number} of {date}, had {before}. That makes {more} on this one.',
    noDue: 'The paper names no day. {days} days are taken, as on the last bills.',
  },
  field: {
    no: 'Bill number', date: 'Date', due: 'Due', net: 'Net', vat: 'VAT {rate} %', vatShort: 'VAT', total: 'Total', account: 'Account', rate: '{rate} %',
    was: 'Paper: {was}', discount: 'With {percent} % discount', until: 'until {date}',
    accountLast: 'As on the last bill of {date}', accountOther: 'The last bill of {date} went to {account}', accountFirst: 'The usual account of this supplier',
  },
  entry: 'Entry', entryLate: '{month} is filed. The entry carries today\'s date, {date}.',
  debit: 'The supplier collects it on {date}.',
  approve: 'Approve', approveNext: 'Approve and next', ask: 'Return to Jonas', discard: 'Discard this document',
  paper: { label: 'Page of {name}', taller: 'Whole page', shorter: 'Page and fields', failed: 'The document store did not answer.' },
  receipt: {
    line: 'Paid by the bank line of {date}, {party}, {amount}.', none: 'No bank line fits this receipt yet.', toBank: 'Show it on the bank page',
    place: 'Place it with the bank line', placeNext: 'Place with the bank line',
  },
  copy: {
    title: 'The same bill twice?', this: 'This one', other: 'The other', came: 'Came in',
    otherState: { check: 'The other one still has to be checked.', returned: 'Jonas has the other one.', approved: 'The other one is approved.', ordered: 'The other one is ordered to be paid.', paid: 'The other one is paid.' }, discard: 'Discard this copy', another: 'It is another bill',
  },
  returning: {
    title: 'Return to Jonas', what: 'What should he find out?', send: 'Return to Jonas',
    noDue: 'There is no due date on it. When do they want the money?', price: 'They took {before} {unit} last time and {now} now. Did we agree to that?', none: '',
  },
  returned: { title: 'Jonas has it since {time}', takeBack: 'Check it myself' },
  done: {
    approved: 'Approved: {party}, {amount}', placed: 'Placed with its bank line: {party}, {amount}', returned: 'Returned to Jonas: {party}', takenBack: 'Back in the list: {party}',
    discarded: 'Discarded: {party}, {number}', kept: '{number} counts as a bill of its own', reopened: 'Back to checking: {party}, {number}', orderCancelled: 'Order cancelled: {party}, {amount}',
  },
  clear: {
    title: 'Everything is checked.', pay: '{n} bill is ready to pay, {amount}. | {n} bills are ready to pay, {amount}.', nothing: 'No bill waits to be paid.', returned: 'Jonas still has {n}. | Jonas still has {n}.',
    toPay: 'Go to payments', toVat: 'Check the VAT return',
  },
  none: { title: 'No bills yet', text: 'Drop a PDF, a photo or an e-invoice anywhere on this page. It is read, and you check what was read.' },
  all: {
    search: 'Search supplier, number, amount', caption: 'All bills', debit: 'Direct debit', column: { supplier: 'Supplier', about: 'For', number: 'Bill', date: 'Date', state: 'State', gross: 'EUR' },
  },
  detail: {
    check: 'Waits to be checked', toPay: 'To be paid on {date}', debit: 'The supplier collects it on {date}', ordered: 'Leaves the account on {date}', paid: 'Paid on {date}',
    toCheck: 'Check it', saves: 'Until {date} the discount saves {amount}.', reopen: 'Back to checking', cancelOrder: 'Cancel the order', history: 'So far', entry: 'Entry', facts: 'As it was approved', read: 'The paper says {was}',
    happened: { came: { mail: 'Came by mail', scan: 'Scanned', upload: 'Uploaded' }, posted: 'Posted', approved: 'Approved', ordered: '{amount} ordered for {date}', paid: '{amount} paid', discount: '{amount} saved by the discount', fromBank: 'bank line' },
  },
  keys: { group: 'Bills', approve: 'Approve and go on' },
}

const de: typeof en = {
  title: 'Belege',
  tabs: { label: 'Belege', check: 'Zu prüfen', pay: 'Zu bezahlen', all: 'Alle' },
  about: {
    b01: 'Werkstattmiete November', b02: 'Ungestrichen 120 g, 18 Pakete', b03: 'Buchpapier 90 g, creme, 1,2 t', b04: 'Layoutsoftware, 5 Plätze, November', b05: 'Fadenheften, 1.200 Bücher',
    b06: 'Internet und Telefon, November', b07: 'Farbe Schwarz und Cyan, 10 Dosen', b08: '23 Fahrten, 01.11. bis 20.11.', b09: 'Strom, Abschlag November', b10: 'Laufende Buchführung, Oktober',
    b11: 'Feinkarton, 12 Pakete', b12: 'Klebebinden, 1.000 Bücher', b13: 'Werkstattmiete Dezember', b14: 'Farbe Magenta und Weiß, 12 Dosen', b15: 'Farbe Magenta und Weiß, 12 Dosen', b16: '19 Fahrten, 21.11. bis 04.12.',
    r1: 'Briefmarken', r2: 'Diesel, Lieferwagen', r3: 'Briefmarken und Archivkartons', r4: 'Bahn Kiel - Hamburg und zurück', r5: 'Diesel, Lieferwagen', upload: 'Strom, Dezember',
  },
  unit: { pack: 'je Paket', tin: 'je Dose', tonne: 'je Tonne', book: 'je Stück', seat: 'je Platz', hour: 'je Stunde', month: 'im Monat', trip: 'je Fahrt', flat: 'pauschal' },
  came: { mail: 'per Mail am {date}', scan: 'gescannt am {date}', upload: 'heute hochgeladen', none: 'vom {date}' },
  arrived: { mail: 'per Mail, {date}', scan: 'gescannt, {date}', upload: 'hochgeladen, {date}', none: '{date}' },
  upload: {
    open: 'Beleg hochladen', drop: 'Loslassen, dann wird der Beleg gelesen', title: '{name} wird gelesen',
    step: { store: 'Die Datei wird abgelegt', read: 'Nummer, Daten und Beträge werden gelesen', supplier: 'Der Lieferant wird gesucht' },
    read: 'Gelesen: {party}, {amount}', demo: 'Das ist ein Beispiel: Deine Datei bleibt im Browser und wird nicht gelesen.', dismiss: 'Aus der Liste nehmen',
  },
  list: {
    label: 'Belege zu prüfen', returned: 'Bei Jonas',
    due: 'USt {month}, fällig {day}',
    missing: '{n} Beleg vom {month} zu prüfen | {n} Belege vom {month} zu prüfen',
    lines: 'Alle Belege sind da, {n} Bankzeile ist offen | Alle Belege sind da, {n} Bankzeilen sind offen', complete: 'Der {month} ist vollständig, prüf die Voranmeldung', filed: 'Die Voranmeldung ist raus',
    dueOn: 'fällig {day}', debitOn: 'Einzug {day}', receipt: 'bezahlt',
  },
  look: {
    short: { copy: 'Zweite Kopie von {number}', price: 'Preis um {percent} % gestiegen', noDue: 'Kein Fälligkeitstag darauf' },
    price: '{now} {unit}. Auf dem letzten Beleg, {number} vom {date}, waren es {before}. Das macht hier {more} aus.',
    noDue: 'Auf dem Papier steht kein Tag. Angenommen sind {days} Tage, wie auf den letzten Belegen.',
  },
  field: {
    no: 'Belegnummer', date: 'Datum', due: 'Fällig', net: 'Netto', vat: 'USt {rate} %', vatShort: 'USt', total: 'Summe', account: 'Konto', rate: '{rate} %',
    was: 'Papier: {was}', discount: 'Mit {percent} % Skonto', until: 'bis {date}',
    accountLast: 'Wie auf dem letzten Beleg vom {date}', accountOther: 'Der letzte Beleg vom {date} ging auf {account}', accountFirst: 'Das übliche Konto dieses Lieferanten',
  },
  entry: 'Buchung', entryLate: '{month} ist übermittelt. Die Buchung trägt das Datum von heute, {date}.',
  debit: 'Der Lieferant bucht am {date} ab.',
  approve: 'Freigeben', approveNext: 'Freigeben und weiter', ask: 'Zurück an Jonas', discard: 'Diesen Beleg verwerfen',
  paper: { label: 'Seite von {name}', taller: 'Ganze Seite', shorter: 'Seite und Felder', failed: 'Die Belegablage hat nicht geantwortet.' },
  receipt: {
    line: 'Bezahlt mit der Bankzeile vom {date}, {party}, {amount}.', none: 'Zu diesem Beleg passt noch keine Bankzeile.', toBank: 'Auf der Bankseite zeigen',
    place: 'Der Bankzeile zuordnen', placeNext: 'Der Bankzeile zuordnen',
  },
  copy: {
    title: 'Zweimal derselbe Beleg?', this: 'Dieser', other: 'Der andere', came: 'Eingang',
    otherState: { check: 'Der andere ist noch zu prüfen.', returned: 'Den anderen hat Jonas.', approved: 'Der andere ist freigegeben.', ordered: 'Für den anderen ist die Zahlung beauftragt.', paid: 'Der andere ist bezahlt.' }, discard: 'Diese Kopie verwerfen', another: 'Es ist ein eigener Beleg',
  },
  returning: {
    title: 'Zurück an Jonas', what: 'Was soll er herausfinden?', send: 'Zurück an Jonas',
    noDue: 'Es steht kein Fälligkeitstag darauf. Bis wann wollen sie das Geld?', price: 'Letztes Mal waren es {before} {unit}, jetzt sind es {now}. War das so vereinbart?', none: '',
  },
  returned: { title: 'Jonas hat ihn seit {time}', takeBack: 'Selbst prüfen' },
  done: {
    approved: 'Freigegeben: {party}, {amount}', placed: 'Der Bankzeile zugeordnet: {party}, {amount}', returned: 'Zurück an Jonas: {party}', takenBack: 'Wieder in der Liste: {party}',
    discarded: 'Verworfen: {party}, {number}', kept: '{number} zählt als eigener Beleg', reopened: 'Wieder zu prüfen: {party}, {number}', orderCancelled: 'Auftrag storniert: {party}, {amount}',
  },
  clear: {
    title: 'Alles ist geprüft.', pay: '{n} Beleg kann bezahlt werden, {amount}. | {n} Belege können bezahlt werden, {amount}.', nothing: 'Kein Beleg wartet auf eine Zahlung.', returned: 'Bei Jonas liegt noch {n}. | Bei Jonas liegen noch {n}.',
    toPay: 'Zu den Zahlungen', toVat: 'Voranmeldung prüfen',
  },
  none: { title: 'Noch keine Belege', text: 'Zieh ein PDF, ein Foto oder eine E-Rechnung irgendwo auf diese Seite. Sie wird gelesen, und du prüfst, was gelesen wurde.' },
  all: {
    search: 'Lieferant, Nummer, Betrag suchen', caption: 'Alle Belege', debit: 'Einzug', column: { supplier: 'Lieferant', about: 'Wofür', number: 'Beleg', date: 'Datum', state: 'Stand', gross: 'EUR' },
  },
  detail: {
    check: 'Wartet auf die Prüfung', toPay: 'Zu bezahlen am {date}', debit: 'Der Lieferant bucht am {date} ab', ordered: 'Geht am {date} vom Konto ab', paid: 'Bezahlt am {date}',
    toCheck: 'Prüfen', saves: 'Bis zum {date} spart das Skonto {amount}.', reopen: 'Noch einmal prüfen', cancelOrder: 'Auftrag stornieren', history: 'Bisher', entry: 'Buchung', facts: 'So freigegeben', read: 'Auf dem Papier steht {was}',
    happened: { came: { mail: 'Per Mail gekommen', scan: 'Gescannt', upload: 'Hochgeladen' }, posted: 'Gebucht', approved: 'Freigegeben', ordered: '{amount} beauftragt für den {date}', paid: '{amount} bezahlt', discount: '{amount} durch Skonto gespart', fromBank: 'Bankzeile' },
  },
  keys: { group: 'Belege', approve: 'Freigeben und weiter' },
}

export const billTexts = { en, de }
