// Profit and loss, the accounts, and the sheet of one account.
const en = {
  title: 'Reports', picker: 'Period', export: 'Export', month: 'Month',
  keys: { previous: 'Period before', next: 'Period after' },
  outside: { title: 'No entries in {year}', before: 'The books start on {date}.', after: 'This period has not begun yet.', to: 'Go to {month}' },
  left: 'Result in {month}', leftSoFar: 'Result in {month} so far', than: 'in {month}', against: 'against {month}', legend: '{month}, and below it the change against {before}',
  driver: { moreFor: 'cost {amount} more', lessFor: 'cost {amount} less', moreFrom: 'brought in {amount} more', lessFrom: 'brought in {amount} less' },
  missing: {
    lines: '{n} bank line | {n} bank lines', bills: '{n} bill of {amount} net | {n} bills of {amount} net',
    text: '{month} is not complete: {what} is missing here, so the result will still change. | {month} is not complete: {what} are missing here, so the result will still change.',
    toBank: 'Place it | Place them', toBills: 'Check it | Check them', lineOf: 'Place the line | Place the lines', billOf: 'Check the bill | Check the bills',
  },
  legendBalance: 'Balance on {date}, and under the name what moved',
  chart: 'Result per month {year}, EUR', result: 'Result', amount: 'EUR', soFar: '{month} so far',
  caption: 'Profit and loss, {month}',
  column: { no: 'Number', name: 'Account', change: 'Change', total: '{from} to {to}', average: 'Average', share: 'Of revenue', balance: 'Balance {date}', debit: 'Debit', credit: 'Credit', date: 'Date', text: 'Text', document: 'Document', against: 'Against', sheetBalance: 'Balance' },
  side: { debit: 'Dr', credit: 'Cr' },
  group: { Revenue: 'Revenue', Materials: 'Materials', Staff: 'Staff', Premises: 'Premises', 'Van and travel': 'Van and travel', Selling: 'Selling', Office: 'Office', Depreciation: 'Depreciation', 'Interest and taxes': 'Interest and taxes', 'Fixed assets': 'Fixed assets', 'Current assets': 'Current assets', VAT: 'VAT', Liabilities: 'Liabilities', Equity: 'Equity', 'Carried forward': 'Carried forward' },
  class: { 0: '{key} Fixed assets and capital', 1: '{key} Money, open items and VAT', 2: '{key} Interest and other', 3: '{key} Purchases and stock', 4: '{key} Running costs', 8: '{key} Revenue', 9: '{key} Carried forward' },
  none: { title: 'Nothing earned or spent in {month} yet', text: 'The result builds itself from invoices, bills and bank lines.' },
  noAccounts: { title: 'Nothing on any account yet', text: 'An account is listed with its first entry.' },
  trial: 'Accounts from {from} to {to}', search: 'Number or name', sum: 'Sum',
  totalsOnly: 'Until {date} the accounts hold monthly totals of the previous software; its balances arrive on that day.',
  file: { result: 'result-{month}.csv', accounts: 'accounts-{period}.csv', sheet: 'account-{no}-{period}.csv' },
  sheet: {
    back: 'Accounts', opening: 'Balance on {date}', caption: 'Account {account}, {from} to {to}', reversed: 'Reversed', more: '+{n}', sums: 'Debit {debit}, credit {credit}', debit: 'Debit {debit}', credit: 'Credit {credit}', search: 'Text, number or amount', found: '{n} of {all} entry | {n} of {all} entries',
    none: 'No entries in {period}', unchanged: 'The balance is unchanged at {amount}.', empty: 'Nothing has been booked on it.',
    spent: 'Costs, {period}', earned: 'Revenue, {period}', chart: '{account} per month {year}, EUR',
    missing: {
      bills: 'Bill {number} of {supplier} is missing here, {amount} net: it is not checked yet. | {n} bills are missing here, {amount} net: they are not checked yet.',
      lines: '{n} bank line is missing here, {amount}: it has no place yet. | {n} bank lines are missing here, {amount} in all: they have no place yet.',
    },
    unknown: { title: 'There is no account {no}', text: 'The nearest ones:' },
    keys: { group: 'Account sheet' },
  },
}

const de: typeof en = {
  title: 'Berichte', picker: 'Zeitraum', export: 'Exportieren', month: 'Monat',
  keys: { previous: 'Zeitraum davor', next: 'Zeitraum danach' },
  outside: { title: 'Keine Buchungen in {year}', before: 'Die Bücher beginnen am {date}.', after: 'Dieser Zeitraum hat noch nicht begonnen.', to: 'Zum {month}' },
  left: 'Ergebnis im {month}', leftSoFar: 'Ergebnis im {month} bisher', than: 'im {month}', against: 'gegenüber {month}', legend: '{month}, darunter die Veränderung gegenüber {before}',
  driver: { moreFor: 'kostete {amount} mehr', lessFor: 'kostete {amount} weniger', moreFrom: 'brachte {amount} mehr', lessFrom: 'brachte {amount} weniger' },
  missing: {
    lines: '{n} Bankumsatz | {n} Bankumsätze', bills: '{n} Beleg über {amount} netto | {n} Belege über {amount} netto',
    text: 'Der {month} ist nicht vollständig: {what} fehlt hier noch, das Ergebnis ändert sich also. | Der {month} ist nicht vollständig: {what} fehlen hier noch, das Ergebnis ändert sich also.',
    toBank: 'Zuordnen | Zuordnen', toBills: 'Prüfen | Prüfen', lineOf: 'Umsatz zuordnen | Umsätze zuordnen', billOf: 'Beleg prüfen | Belege prüfen',
  },
  legendBalance: 'Saldo am {date}, unter dem Namen die Bewegung',
  chart: 'Ergebnis je Monat {year}, EUR', result: 'Ergebnis', amount: 'EUR', soFar: '{month} bisher',
  caption: 'Gewinn- und Verlustrechnung, {month}',
  column: { no: 'Nummer', name: 'Konto', change: 'Veränderung', total: '{from} bis {to}', average: 'Durchschnitt', share: 'Vom Umsatz', balance: 'Saldo {date}', debit: 'Soll', credit: 'Haben', date: 'Datum', text: 'Text', document: 'Beleg', against: 'Gegenkonto', sheetBalance: 'Saldo' },
  side: { debit: 'S', credit: 'H' },
  group: { Revenue: 'Umsatzerlöse', Materials: 'Material und Fremdleistungen', Staff: 'Personal', Premises: 'Raumkosten', 'Van and travel': 'Fahrzeug und Reisen', Selling: 'Vertrieb', Office: 'Büro und Verwaltung', Depreciation: 'Abschreibungen', 'Interest and taxes': 'Zinsen und Steuern', 'Fixed assets': 'Anlagevermögen', 'Current assets': 'Umlaufvermögen', VAT: 'Umsatzsteuer', Liabilities: 'Verbindlichkeiten', Equity: 'Eigenkapital', 'Carried forward': 'Vorträge' },
  class: { 0: '{key} Anlage- und Kapitalkonten', 1: '{key} Finanz- und Privatkonten', 2: '{key} Abgrenzungskonten', 3: '{key} Wareneingang und Bestand', 4: '{key} Betriebliche Aufwendungen', 8: '{key} Erlöskonten', 9: '{key} Vortragskonten' },
  none: { title: 'Im {month} noch nichts verdient oder ausgegeben', text: 'Das Ergebnis entsteht aus Rechnungen, Belegen und Bankumsätzen.' },
  noAccounts: { title: 'Noch nichts auf einem Konto', text: 'Ein Konto steht hier mit seiner ersten Buchung.' },
  trial: 'Summen und Salden vom {from} bis {to}', search: 'Nummer oder Name', sum: 'Summe',
  totalsOnly: 'Bis zum {date} stehen auf den Konten Monatssummen aus dem Vorsystem; seine Salden kommen an diesem Tag.',
  file: { result: 'ergebnis-{month}.csv', accounts: 'konten-{period}.csv', sheet: 'konto-{no}-{period}.csv' },
  sheet: {
    back: 'Konten', opening: 'Saldo am {date}', caption: 'Konto {account}, {from} bis {to}', reversed: 'Storniert', more: '+{n}', sums: 'Soll {debit}, Haben {credit}', debit: 'Soll {debit}', credit: 'Haben {credit}', search: 'Text, Nummer oder Betrag', found: '{n} von {all} Buchung | {n} von {all} Buchungen',
    none: 'Keine Buchungen im Zeitraum {period}', unchanged: 'Der Saldo bleibt {amount}.', empty: 'Auf dem Konto wurde noch nichts gebucht.',
    spent: 'Kosten, {period}', earned: 'Erlöse, {period}', chart: '{account} je Monat {year}, EUR',
    missing: {
      bills: 'Beleg {number} von {supplier} fehlt hier noch, {amount} netto: Er ist nicht geprüft. | {n} Belege fehlen hier noch, {amount} netto: Sie sind nicht geprüft.',
      lines: '{n} Bankumsatz fehlt hier noch, {amount}: Er ist nicht zugeordnet. | {n} Bankumsätze fehlen hier noch, zusammen {amount}: Sie sind nicht zugeordnet.',
    },
    unknown: { title: 'Es gibt kein Konto {no}', text: 'Die nächsten:' },
    keys: { group: 'Kontoblatt' },
  },
}

export const reports = { en, de }
