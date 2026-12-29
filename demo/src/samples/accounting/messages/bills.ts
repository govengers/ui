// The Bills views: the documents to check, all of them, and what about a document needs a look.

const en = {
  title: 'Bills',
  tabs: { label: 'Bills', check: 'To check', pay: 'To pay', all: 'All' },
  unit: { pack: 'per pack', tin: 'per tin', tonne: 'per tonne', book: 'per copy', seat: 'per seat', hour: 'per hour', month: 'per month', trip: 'per trip', flat: 'flat' },
  came: { mail: 'by mail on {date}', scan: 'scanned on {date}', upload: 'uploaded today', none: 'of {date}' },
  arrived: { mail: 'by mail, {date}', scan: 'scanned, {date}', upload: 'uploaded, {date}', none: '{date}' },
  upload: {
    open: 'Upload a document', drop: 'Drop the bill to have it read', title: 'Reading {name}',
    step: { store: 'Storing the file', read: 'Reading number, dates and amounts', supplier: 'Looking for the supplier' },
    read: 'Read: {party}, {amount}', demo: 'This is a sample: your file stays in the browser and is not read.', dismiss: 'Take it off the list', waiting: '{n} more waits. | {n} more wait.', leaveOut: 'Go on without it',
  },
  list: {
    label: 'Documents to check', returned: 'With Jonas', answered: 'Jonas answered',
    dueOn: 'due {day}', debitOn: 'debit {day}', receipt: 'paid',
  },
  look: {
    short: { copy: 'Second copy of {number}', price: 'Price up by {percent}\u00a0%', noDue: 'No due date on it' },
    price: '{now} {unit}. The last bill, {number} of {date}, had {before}. {qty} × {rise} makes {more} more before VAT.', prices: '{now} {unit}. The last bill, {number} of {date}, had {before}. With the other lines that makes {more} more before VAT.',
    noDue: 'The paper names no day. {days} days are taken, as on the last bills.',
  },
  field: {
    supplier: 'Supplier', no: 'Bill number', date: 'Date', due: 'Due', net: 'Net', vat: 'VAT {rate}\u00a0%', vatShort: 'VAT', total: 'Total', account: 'Account', rate: '{rate}\u00a0%',
    was: 'Paper: {was}', totalMore: 'The paper says {was}. This is {apart} more.', totalLess: 'The paper says {was}. This is {apart} less.', wasNone: 'Paper: no day', dueFrom: 'Not on the paper. {person} asked them.', price: 'Price', known: 'Bill {number} of this supplier is there already, of {date} over {amount}.', discount: 'With {percent}\u00a0% discount', until: 'until {date}',
    accountLast: 'As on the last bill of {date}', accountOther: 'The last bill of {date} went to {account}', accountFirst: 'The usual account of this supplier',
  },
  entry: 'Entry', entryLate: '{month} is filed. The entry carries today\'s date, {date}.',
  debit: 'The supplier collects it on {date}.',
  approve: 'Approve', approveNext: 'Approve and next', ask: 'Ask Jonas', discard: 'Discard this document',
  paper: { label: 'Page of {name}', taller: 'Whole page', shorter: 'Page and fields', failed: 'The document store did not answer.' },
  receipt: {
    line: 'Paid by the bank line of {date}, {party}, {amount}.', none: 'No bank line fits this receipt yet.', toBank: 'Show it on the bank page',
    place: 'Place it with the bank line', placeNext: 'Place with the bank line',
  },
  copy: {
    title: 'The same bill twice?', this: 'This one', other: 'The other',
    otherState: { check: 'The other one still has to be checked.', returned: 'Jonas has the other one.', approved: 'The other one is approved.', ordered: 'The other one is ordered to be paid.', paid: 'The other one is paid.', reversed: 'The other one was reversed.' }, discard: 'Discard this copy', another: 'It is another bill',
  },
  returning: {
    title: 'Ask Jonas', what: 'What should he find out?', send: 'Ask Jonas',
    noDue: 'There is no due date on it. When do they want the money?', price: 'They took {before} {unit} last time and {now} now. Did we agree to that?', none: '',
  },
  returned: { title: 'Waits for Jonas Wirth', takeBack: 'Check it myself' },
  done: {
    approved: 'Approved: {party}, {amount}', placed: 'Placed with its bank line: {party}, {amount}', returned: 'Jonas was asked: {party}', takenBack: 'Back in the list: {party}',
    discarded: 'Discarded: {party}, {number}', kept: '{number} counts as a bill of its own', reopened: 'Back to checking: {party}, {number}', orderCancelled: 'Order cancelled: {party}, {amount}',
  },
  clear: {
    title: 'Everything is checked.', pay: '{n} bill is ready to pay, {amount}. | {n} bills are ready to pay, {amount}.', nothing: 'No bill waits to be paid.', returned: 'Jonas still has {n}. | Jonas still has {n}.',
    toPay: 'Go to payments', toVat: 'Check the VAT return',
  },
  lost: { title: 'This document is not here any more', text: 'It was discarded, or the link is an old one.', toList: 'Documents to check' },
  none: { title: 'No bills yet', text: 'Drop a PDF, a photo or an e-invoice anywhere on this page. It is read, and you check what was read.' },
  all: {
    search: 'Search supplier, number, amount', caption: 'All bills', debit: 'Direct debit', column: { supplier: 'Supplier', about: 'For', number: 'Bill', date: 'Date', state: 'State', gross: 'EUR' },
  },
  detail: {
    check: 'Waits to be checked', toPay: 'To be paid on {date}', debit: 'The supplier collects it on {date}', ordered: 'Leaves the account on {date}', paid: 'Paid on {date}', reversed: 'Reversed on {date}, nothing is owed', moved: 'The bank has paid it. Its line is still to place.',
    toCheck: 'Check it', saves: 'Until {date} the discount saves {amount}.', reopen: 'Back to checking', cancelOrder: 'Cancel the order', history: 'So far', entry: 'Entry', replaced: 'Written on {date} in place of the first one, which was reversed.', facts: 'As it was approved', read: 'The paper says {was}', readNone: 'The paper names no day',
    happened: { came: { mail: 'Came by mail', scan: 'Scanned', upload: 'Uploaded' }, posted: 'Posted', approved: 'Approved', ordered: '{amount} ordered for {date}', paid: '{amount} paid', discount: '{amount} saved by the discount', fee: '{amount} kept by a bank', fromBank: 'bank line' },
  },
  keys: { group: 'Bills', approve: 'Approve and go on' },
}

const de: typeof en = {
  title: 'Belege',
  tabs: { label: 'Belege', check: 'Zu prüfen', pay: 'Zu bezahlen', all: 'Alle' },
  unit: { pack: 'je Paket', tin: 'je Dose', tonne: 'je Tonne', book: 'je Stück', seat: 'je Platz', hour: 'je Stunde', month: 'im Monat', trip: 'je Fahrt', flat: 'pauschal' },
  came: { mail: 'per Mail am {date}', scan: 'gescannt am {date}', upload: 'heute hochgeladen', none: 'vom {date}' },
  arrived: { mail: 'per Mail, {date}', scan: 'gescannt, {date}', upload: 'hochgeladen, {date}', none: '{date}' },
  upload: {
    open: 'Beleg hochladen', drop: 'Loslassen, dann wird der Beleg gelesen', title: '{name} wird gelesen',
    step: { store: 'Die Datei wird abgelegt', read: 'Nummer, Daten und Beträge werden gelesen', supplier: 'Der Lieferant wird gesucht' },
    read: 'Gelesen: {party}, {amount}', demo: 'Das ist ein Beispiel: Deine Datei bleibt im Browser und wird nicht gelesen.', dismiss: 'Aus der Liste nehmen', waiting: '{n} weitere wartet. | {n} weitere warten.', leaveOut: 'Ohne diese weiter',
  },
  list: {
    label: 'Belege zu prüfen', returned: 'Bei Jonas', answered: 'Jonas hat geantwortet',
    dueOn: 'fällig {day}', debitOn: 'Einzug {day}', receipt: 'bezahlt',
  },
  look: {
    short: { copy: 'Zweite Kopie von {number}', price: 'Preis um {percent}\u00a0% gestiegen', noDue: 'Kein Fälligkeitstag darauf' },
    price: '{now} {unit}. Auf dem letzten Beleg, {number} vom {date}, waren es {before}. {qty} × {rise} macht {more} mehr vor Steuer.', prices: '{now} {unit}. Auf dem letzten Beleg, {number} vom {date}, waren es {before}. Mit den anderen Positionen macht das {more} mehr vor Steuer.',
    noDue: 'Auf dem Papier steht kein Tag. Angenommen sind {days} Tage, wie auf den letzten Belegen.',
  },
  field: {
    supplier: 'Lieferant', no: 'Belegnummer', date: 'Datum', due: 'Fällig', net: 'Netto', vat: 'USt {rate}\u00a0%', vatShort: 'USt', total: 'Summe', account: 'Konto', rate: '{rate}\u00a0%',
    was: 'Papier: {was}', totalMore: 'Auf dem Papier stehen {was}. Das sind {apart} mehr.', totalLess: 'Auf dem Papier stehen {was}. Das sind {apart} weniger.', wasNone: 'Papier: kein Tag', dueFrom: 'Nicht auf dem Papier. {person} hat nachgefragt.', price: 'Preis', known: 'Beleg {number} dieses Lieferanten gibt es schon, vom {date} über {amount}.', discount: 'Mit {percent}\u00a0% Skonto', until: 'bis {date}',
    accountLast: 'Wie auf dem letzten Beleg vom {date}', accountOther: 'Der letzte Beleg vom {date} ging auf {account}', accountFirst: 'Das übliche Konto dieses Lieferanten',
  },
  entry: 'Buchung', entryLate: '{month} ist übermittelt. Die Buchung trägt das Datum von heute, {date}.',
  debit: 'Der Lieferant bucht am {date} ab.',
  approve: 'Freigeben', approveNext: 'Freigeben und weiter', ask: 'Jonas fragen', discard: 'Diesen Beleg verwerfen',
  paper: { label: 'Seite von {name}', taller: 'Ganze Seite', shorter: 'Seite und Felder', failed: 'Die Belegablage hat nicht geantwortet.' },
  receipt: {
    line: 'Bezahlt mit dem Bankumsatz vom {date}, {party}, {amount}.', none: 'Zu diesem Beleg passt noch kein Bankumsatz.', toBank: 'Auf der Bankseite zeigen',
    place: 'Dem Bankumsatz zuordnen', placeNext: 'Dem Bankumsatz zuordnen',
  },
  copy: {
    title: 'Zweimal derselbe Beleg?', this: 'Dieser', other: 'Der andere',
    otherState: { check: 'Der andere ist noch zu prüfen.', returned: 'Den anderen hat Jonas.', approved: 'Der andere ist freigegeben.', ordered: 'Für den anderen ist die Zahlung beauftragt.', paid: 'Der andere ist bezahlt.', reversed: 'Der andere ist storniert.' }, discard: 'Kopie verwerfen', another: 'Es ist ein eigener Beleg',
  },
  returning: {
    title: 'Jonas fragen', what: 'Was soll er herausfinden?', send: 'Jonas fragen',
    noDue: 'Es steht kein Fälligkeitstag darauf. Bis wann wollen sie das Geld?', price: 'Letztes Mal waren es {before} {unit}, jetzt sind es {now}. War das so vereinbart?', none: '',
  },
  returned: { title: 'Wartet auf Jonas Wirth', takeBack: 'Selbst prüfen' },
  done: {
    approved: 'Freigegeben: {party}, {amount}', placed: 'Dem Bankumsatz zugeordnet: {party}, {amount}', returned: 'Jonas ist gefragt: {party}', takenBack: 'Wieder in der Liste: {party}',
    discarded: 'Verworfen: {party}, {number}', kept: '{number} zählt als eigener Beleg', reopened: 'Wieder zu prüfen: {party}, {number}', orderCancelled: 'Auftrag storniert: {party}, {amount}',
  },
  clear: {
    title: 'Alles ist geprüft.', pay: '{n} Beleg kann bezahlt werden, {amount}. | {n} Belege können bezahlt werden, {amount}.', nothing: 'Kein Beleg wartet auf eine Zahlung.', returned: 'Bei Jonas liegt noch {n}. | Bei Jonas liegen noch {n}.',
    toPay: 'Zu den Zahlungen', toVat: 'Voranmeldung prüfen',
  },
  lost: { title: 'Diesen Beleg gibt es hier nicht mehr', text: 'Er wurde verworfen, oder der Link ist alt.', toList: 'Zu den Belegen' },
  none: { title: 'Noch keine Belege', text: 'Zieh ein PDF, ein Foto oder eine E-Rechnung irgendwo auf diese Seite. Sie wird gelesen, und du prüfst, was gelesen wurde.' },
  all: {
    search: 'Lieferant, Nummer, Betrag suchen', caption: 'Alle Belege', debit: 'Einzug', column: { supplier: 'Lieferant', about: 'Wofür', number: 'Beleg', date: 'Datum', state: 'Status', gross: 'EUR' },
  },
  detail: {
    check: 'Wartet auf die Prüfung', toPay: 'Zu bezahlen am {date}', debit: 'Der Lieferant bucht am {date} ab', ordered: 'Geht am {date} vom Konto ab', paid: 'Bezahlt am {date}', reversed: 'Storniert am {date}, nichts ist offen', moved: 'Die Bank hat ihn bezahlt. Der Umsatz ist noch zuzuordnen.',
    toCheck: 'Prüfen', saves: 'Bis zum {date} spart das Skonto {amount}.', reopen: 'Noch einmal prüfen', cancelOrder: 'Auftrag stornieren', history: 'Bisher', entry: 'Buchung', replaced: 'Am {date} anstelle der ersten gebucht, die storniert wurde.', facts: 'So freigegeben', read: 'Auf dem Papier steht {was}', readNone: 'Auf dem Papier steht kein Tag',
    happened: { came: { mail: 'Per Mail gekommen', scan: 'Gescannt', upload: 'Hochgeladen' }, posted: 'Gebucht', approved: 'Freigegeben', ordered: '{amount} beauftragt für den {date}', paid: '{amount} bezahlt', discount: '{amount} durch Skonto gespart', fee: '{amount} Gebühr einer Bank', fromBank: 'Bankumsatz' },
  },
  keys: { group: 'Belege', approve: 'Freigeben und weiter' },
}

export const billTexts = { en, de }
