// The words of the archive that more than one view says: what a document is, where it stands, what is
// known of it, when.
export const words = {
  en: {
    type: { invoice: 'Invoice', offer: 'Offer', contract: 'Contract', lease: 'Lease', letter: 'Letter', bankStatement: 'Bank statement', annualAccounts: 'Annual accounts', inspection: 'Inspection', temperatureLog: 'Temperature log', dataSheet: 'Data sheet', instruction: 'Work instruction', insurance: 'Insurance', record: 'Record', none: 'Not known yet' },
    state: { reading: 'Reading text', incoming: 'To file', draft: 'Draft', inApproval: 'In approval', approved: 'Approved', sentBack: 'Sent back', filed: 'Filed' },
    source: { mail: 'by mail', scan: 'scanned', upload: 'uploaded', created: 'written here' },
    field: {
      supplier: 'Supplier', amount: 'Amount', discount: 'Discount', discountUntil: 'Discount until', payBy: 'Pay by', order: 'Order', number: 'Number', period: 'Period', landlord: 'Landlord', rent: 'Rent a month', rentBefore: 'Rent before',
      term: 'Runs until', notice: 'Notice', customer: 'Customer', places: 'Pallet places', object: 'Object', inspected: 'Inspected', nextInspection: 'Next inspection', area: 'Applies to', valid: 'Valid from', insurer: 'Insurer', premium: 'Premium', sender: 'Sender', year: 'Year',
    },
    discountUntil: '{amount} until {day}',
    version: 'Version {n}',
    due: { on: 'Due {day}', today: 'Due today', tomorrow: 'Due tomorrow', late: 'One day late | {n} days late' },
    effect: { moreMoney: '{amount} more ({share})', lessMoney: '{amount} less ({share})', moreMonthly: '{amount} more a month ({share})', lessMonthly: '{amount} less a month ({share})', later: '{span} later', earlier: '{span} earlier', longer: '{span} longer', shorter: '{span} shorter' },
    at: '{day}, {time}',
    you: 'You', youToo: 'you',
  },
  de: {
    type: { invoice: 'Rechnung', offer: 'Angebot', contract: 'Vertrag', lease: 'Mietvertrag', letter: 'Brief', bankStatement: 'Kontoauszug', annualAccounts: 'Jahresabschluss', inspection: 'Prüfung', temperatureLog: 'Temperaturprotokoll', dataSheet: 'Datenblatt', instruction: 'Betriebsanweisung', insurance: 'Versicherung', record: 'Protokoll', none: 'Noch nicht bekannt' },
    state: { reading: 'Text wird gelesen', incoming: 'Abzulegen', draft: 'Entwurf', inApproval: 'In Freigabe', approved: 'Freigegeben', sentBack: 'Zurückgegeben', filed: 'Abgelegt' },
    source: { mail: 'per E-Mail', scan: 'gescannt', upload: 'hochgeladen', created: 'hier geschrieben' },
    field: {
      supplier: 'Lieferant', amount: 'Betrag', discount: 'Skonto', discountUntil: 'Skonto bis', payBy: 'Zahlbar bis', order: 'Auftrag', number: 'Nummer', period: 'Zeitraum', landlord: 'Vermieter', rent: 'Miete im Monat', rentBefore: 'Miete zuvor',
      term: 'Läuft bis', notice: 'Kündigung', customer: 'Kunde', places: 'Palettenplätze', object: 'Gegenstand', inspected: 'Geprüft am', nextInspection: 'Nächste Prüfung', area: 'Gilt für', valid: 'Gültig ab', insurer: 'Versicherer', premium: 'Beitrag', sender: 'Absender', year: 'Jahr',
    },
    discountUntil: '{amount} bis {day}',
    version: 'Version {n}',
    due: { on: 'Fällig {day}', today: 'Heute fällig', tomorrow: 'Morgen fällig', late: 'Einen Tag überfällig | {n} Tage überfällig' },
    effect: { moreMoney: '{amount} mehr ({share})', lessMoney: '{amount} weniger ({share})', moreMonthly: '{amount} mehr im Monat ({share})', lessMonthly: '{amount} weniger im Monat ({share})', later: '{span} später', earlier: '{span} früher', longer: '{span} länger', shorter: '{span} kürzer' },
    at: '{day}, {time}',
    you: 'Sie', youToo: 'Sie',
  },
}
