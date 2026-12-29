// Strazze, the accounting sample: every row the application starts with. Data only, no logic.
// Money is integer cents. The posting rules are in rules/, the proofs that all of it adds up in seed.test.ts.
// Company, people, customers and suppliers are invented.

export type Tax = 'U19' | 'U7' | 'IGL' | 'V19' | 'V7' | 'IGE' | 'RC' | 'none'
export type Account = { no: string; name: string; group: string; tax?: Tax }

export const today = '2026-12-08' // Tuesday; the November VAT return is due on Thursday 10.12.2026

export const company = {
  name: 'Ohlendiek Buchdruck GmbH', street: 'Färbergasse 14', city: '24103 Kiel', vatId: 'DE 000 000 000', taxNo: '00/000/00000',
  mail: 'post@ohlendiek.example', web: 'ohlendiek.example', register: 'Amtsgericht Kiel, HRB 00000', iban: 'DE00 0000 0000 0000 0044 71',
  bank: 'Business account, ending 4471', card: 'Company card, ending 0932', chart: 'SKR03', vat: 'accrual, monthly',
}
export const people = [
  { id: 'nele', name: 'Nele Ohlendiek', role: 'Managing director' }, // the visitor
  { id: 'jonas', name: 'Jonas Wirth', role: 'Office' },
  { id: 'ines', name: 'Ines Petersen', role: 'Tax adviser' },
]

export const accounts: Account[] = [
  { no: '0210', name: 'Machinery', group: 'Fixed assets' },
  { no: '0420', name: 'Office equipment', group: 'Fixed assets' },
  { no: '3970', name: 'Paper and ink in stock', group: 'Current assets' },
  { no: '1000', name: 'Cash', group: 'Current assets' },
  { no: '1200', name: 'Bank', group: 'Current assets' },
  { no: '1400', name: 'Trade receivables', group: 'Current assets' },
  { no: '1571', name: 'Input VAT 7 %', group: 'VAT' },
  { no: '1574', name: 'Input VAT, EU purchases 19 %', group: 'VAT' },
  { no: '1576', name: 'Input VAT 19 %', group: 'VAT' },
  { no: '1577', name: 'Input VAT, reverse charge 19 %', group: 'VAT' },
  { no: '1771', name: 'Output VAT 7 %', group: 'VAT' },
  { no: '1774', name: 'Output VAT, EU purchases 19 %', group: 'VAT' },
  { no: '1776', name: 'Output VAT 19 %', group: 'VAT' },
  { no: '1787', name: 'Output VAT, reverse charge 19 %', group: 'VAT' },
  { no: '1780', name: 'VAT prepayments', group: 'VAT' },
  { no: '1789', name: 'VAT, carried over', group: 'VAT' },
  { no: '0630', name: 'Bank loan', group: 'Liabilities' },
  { no: '1600', name: 'Trade payables', group: 'Liabilities' },
  { no: '1730', name: 'Credit card', group: 'Liabilities' },
  { no: '1740', name: 'Wages payable', group: 'Liabilities' },
  { no: '1741', name: 'Wage tax payable', group: 'Liabilities' },
  { no: '1742', name: 'Social security payable', group: 'Liabilities' },
  { no: '0800', name: 'Share capital', group: 'Equity' },
  { no: '0860', name: 'Retained earnings', group: 'Equity' },
  { no: '9000', name: 'Balances carried forward', group: 'Carried forward' },
  { no: '8300', name: 'Revenue 7 %', group: 'Revenue', tax: 'U7' },
  { no: '8400', name: 'Revenue 19 %', group: 'Revenue', tax: 'U19' },
  { no: '8125', name: 'Deliveries to EU businesses', group: 'Revenue', tax: 'IGL' },
  { no: '8731', name: 'Discounts granted 7 %', group: 'Revenue', tax: 'U7' },
  { no: '8736', name: 'Discounts granted 19 %', group: 'Revenue', tax: 'U19' },
  { no: '3400', name: 'Paper and ink', group: 'Materials', tax: 'V19' },
  { no: '3425', name: 'Paper from the EU', group: 'Materials', tax: 'IGE' },
  { no: '3736', name: 'Discounts received 19 %', group: 'Materials', tax: 'V19' },
  { no: '3100', name: 'Subcontractors', group: 'Materials', tax: 'V19' },
  { no: '4120', name: 'Salaries', group: 'Staff' },
  { no: '4130', name: 'Employer social security', group: 'Staff' },
  { no: '4210', name: 'Rent', group: 'Premises', tax: 'V19' },
  { no: '4240', name: 'Electricity and gas', group: 'Premises', tax: 'V19' },
  { no: '4530', name: 'Van, running costs', group: 'Van and travel', tax: 'V19' },
  { no: '4660', name: 'Travel', group: 'Van and travel', tax: 'V7' },
  { no: '4600', name: 'Advertising', group: 'Selling', tax: 'V19' },
  { no: '4730', name: 'Outbound freight', group: 'Selling', tax: 'V19' },
  { no: '4806', name: 'Software and maintenance', group: 'Office', tax: 'RC' },
  { no: '4910', name: 'Postage', group: 'Office' },
  { no: '4920', name: 'Telephone and internet', group: 'Office', tax: 'V19' },
  { no: '4930', name: 'Office supplies', group: 'Office', tax: 'V19' },
  { no: '4360', name: 'Insurance', group: 'Office' },
  { no: '4955', name: 'Bookkeeping and tax advice', group: 'Office', tax: 'V19' },
  { no: '4970', name: 'Bank charges', group: 'Office' },
  { no: '4830', name: 'Depreciation', group: 'Depreciation' },
  { no: '2100', name: 'Loan interest', group: 'Interest and taxes' },
  { no: '4320', name: 'Trade tax', group: 'Interest and taxes' },
]

/** January to October as monthly totals per account, taken over from the previous software on 31.10.2026. */
export const months2026: Record<string, number[]> = {
  '8300': [742000, 698000, 905000, 868500, 812000, 776000, 502000, 648000, 986000, 1090000],
  '8400': [1368000, 1439500, 1512000, 1486000, 1613500, 1455000, 1108000, 1262000, 1684000, 1594000],
  '8125': [0, 149000, 0, 198000, 0, 0, 0, 149000, 0, 0],
  '8736': [-2140, 0, -3860, -1900, 0, -4120, 0, 0, -3300, -2700],
  '3400': [214300, 198750, 263400, 226800, 241950, 220400, 128600, 171200, 288100, 301500],
  '3425': [0, 286000, 0, 0, 294500, 0, 0, 0, 312000, 0],
  '3100': [96000, 74500, 168000, 121000, 112500, 98000, 42000, 65000, 187000, 214000],
  '4120': [1092000, 1092000, 1092000, 1092000, 1092000, 1092000, 1148000, 1148000, 1148000, 1148000],
  '4130': [226044, 226044, 226044, 226044, 226044, 226044, 237636, 237636, 237636, 237636],
  '4210': [150000, 150000, 150000, 150000, 150000, 150000, 150000, 150000, 150000, 150000],
  '4240': [24800, 24800, 24800, 20300, 20300, 20300, 20300, 20300, 20300, 20300],
  '4530': [14210, 13180, 41960, 15240, 14870, 16330, 9120, 12450, 17080, 16890],
  '4660': [0, 6400, 11250, 0, 4000, 0, 0, 0, 23800, 4000],
  '4600': [0, 18500, 0, 0, 32000, 0, 0, 0, 24500, 0],
  '4730': [18240, 17610, 22980, 20140, 19750, 18890, 11020, 14360, 24610, 26120],
  '4806': [14900, 14900, 14900, 14900, 14900, 14900, 14900, 14900, 14900, 14900],
  '4910': [4500, 4500, 0, 4500, 4500, 0, 4500, 0, 4500, 4500],
  '4920': [6490, 6490, 6490, 6490, 6490, 6490, 6490, 6490, 6490, 6490],
  '4930': [3870, 5120, 2260, 7490, 1980, 4350, 0, 3120, 6840, 3857],
  '4360': [49280, 12840, 12840, 12840, 12840, 12840, 12840, 12840, 12840, 12840],
  '4955': [29000, 29000, 29000, 29000, 148000, 29000, 29000, 29000, 29000, 29000],
  '4970': [1290, 1290, 1470, 1290, 1290, 1470, 1290, 1290, 1470, 1290],
  '4830': [66500, 66500, 66500, 66500, 66500, 66500, 66500, 66500, 66500, 66500],
  '2100': [9133, 9000, 8867, 8733, 8600, 8467, 8333, 8200, 8067, 7600],
  '4320': [0, 115000, 0, 0, 115000, 0, 0, 115000, 0, 0],
}

/** Balances on 31.10.2026, debit positive. 1400, 1600, 1789, 0860 come out of the open items (rules/opening.ts). */
export const opening: Record<string, number> = {
  '0210': 4130000, '0420': 215000, '3970': 680000, '1000': 21435, '1200': 1864290,
  '0630': -2240000, '1730': -31895, '1740': -761244, '1741': -140875, '0800': -2500000,
}

/** `days` to pay, a discount for paying sooner, where invoices are sent. Whoever has a `vatId` is a business in another country of the EU. */
export interface Customer { id: string; name: string; street: string; zip: string; city: string; /** Two letters, `DK`; without it here. */ country?: string; mail: string; days: number; discount?: { percent: number; days: number }; vatId?: string }
export const customers: Customer[] = [
  { id: 'kulturhaus', name: 'Kulturhaus Kranspeicher e.V.', street: 'Am Kranspeicher 3', zip: '24103', city: 'Kiel', mail: 'buero@kranspeicher.example', days: 30, discount: { percent: 2, days: 10 } },
  { id: 'queller', name: 'Edition Queller', street: 'Segelmacherhof 7', zip: '24937', city: 'Flensburg', mail: 'herstellung@queller.example', days: 30 },
  { id: 'siebenfaden', name: 'Brauerei Siebenfaden GmbH', street: 'Malzweg 12', zip: '24340', city: 'Eckernförde', mail: 'rechnung@siebenfaden.example', days: 14 },
  { id: 'treidel', name: 'Museum am Treidelpfad', street: 'Treidelpfad 1', zip: '23552', city: 'Lübeck', mail: 'verwaltung@treidelpfad.example', days: 30 },
  { id: 'zwieback', name: 'Café Zwieback', street: 'Bootshafenstraße 22', zip: '24103', city: 'Kiel', mail: 'moin@cafe-zwieback.example', days: 14 },
  { id: 'harmsen', name: 'Harmsen Fährdienst KG', street: 'Anleger Süd 2', zip: '24376', city: 'Kappeln', mail: 'buchhaltung@harmsen-faehren.example', days: 14 },
  { id: 'holtenau', name: 'Kammerorchester Holtenau e.V.', street: 'Schleusenstraße 41', zip: '24159', city: 'Kiel', mail: 'kasse@orchester-holtenau.example', days: 14 },
  { id: 'sundpapir', name: 'Sundpapir ApS', street: 'Havnegade 18', zip: '6400', city: 'Sønderborg', country: 'DK', mail: 'faktura@sundpapir.example', days: 30, vatId: 'DK 00 00 00 00' },
  { id: 'altmarkt', name: 'Zahnarztpraxis am Alten Markt', street: 'Alter Markt 9', zip: '24103', city: 'Kiel', mail: 'praxis@altermarkt.example', days: 14 },
  { id: 'grothe', name: 'Tischlerei Grothe', street: 'Mühlenkoppel 5', zip: '24211', city: 'Preetz', mail: 'werkstatt@grothe.example', days: 14 },
  { id: 'molenfeuer', name: 'Förderverein Molenfeuer e.V.', street: 'Strandweg 60', zip: '24235', city: 'Laboe', mail: 'schatzmeister@molenfeuer.example', days: 14 },
]
export const suppliers = [
  { id: 'eider', name: 'Papierkontor Eider GmbH', account: '3400' },
  { id: 'varmsund', name: 'Värmsund Bruk AB', account: '3425', country: 'Sweden' },
  { id: 'lorenz', name: 'Farbwerk Lorenz GmbH', account: '3400' },
  { id: 'clausen', name: 'Buchbinderei Clausen', account: '3100' },
  { id: 'packhof', name: 'Packhof Verwaltungs GmbH', account: '4210' },
  { id: 'energie', name: 'Energiewerk Holtenau GmbH', account: '4240' },
  { id: 'moewe', name: 'Kurierdienst Möwe', account: '4730' },
  { id: 'setzkasten', name: 'Setzkasten Software Ltd.', account: '4806', country: 'Ireland' },
  { id: 'fernspeed', name: 'Fernspeed GmbH', account: '4920' },
  { id: 'petersen', name: 'Steuerbüro Ines Petersen', account: '4955' },
]

export interface Line { text: string; qty: number; unit: string; price: number; tax: 'U19' | 'U7' | 'IGL' }
export interface Invoice { no: string; customer: string; date: string; due: string; lines: Line[]; reminders?: string[]; draft?: true }
const l = (text: string, qty: number, unit: string, price: number, tax: Line['tax']): Line => ({ text, qty, unit, price, tax })

export const invoices: Invoice[] = [
  { no: 'RE-2026-0169', customer: 'zwieback', date: '2026-09-18', due: '2026-10-02', reminders: ['2026-10-13', '2026-11-10'], lines: [l('Loyalty cards, 350 g board', 4, '500 pcs', 6700, 'U19')] },
  { no: 'RE-2026-0174', customer: 'holtenau', date: '2026-10-12', due: '2026-10-26', reminders: ['2026-11-12'], lines: [l('Programme booklet, autumn concert, 20 pages', 400, 'pcs', 160, 'U7')] },
  { no: 'RE-2026-0176', customer: 'siebenfaden', date: '2026-10-21', due: '2026-11-04', lines: [l('Bottle labels Kellerbier, wet-strength', 20, '1,000 pcs', 9650, 'U19')] },
  { no: 'RE-2026-0177', customer: 'queller', date: '2026-10-28', due: '2026-11-27', lines: [l('Book "Die Deichgängerin", 212 pages, softcover', 1000, 'pcs', 485, 'U7')] },
  { no: 'RE-2026-0178', customer: 'harmsen', date: '2026-11-03', due: '2026-11-17', lines: [l('Boarding tickets, numbered, pads of 50', 1200, 'pads', 285, 'U19')] },
  { no: 'RE-2026-0179', customer: 'treidel', date: '2026-11-04', due: '2026-12-04', lines: [l('Exhibition catalogue "Hanf und Teer", 128 pages', 800, 'pcs', 720, 'U7')] },
  { no: 'RE-2026-0180', customer: 'altmarkt', date: '2026-11-05', due: '2026-11-19', lines: [l('Appointment cards', 20, '100 pcs', 680, 'U19'), l('New layout and proof', 1, 'flat', 5050, 'U19')] },
  { no: 'RE-2026-0181', customer: 'grothe', date: '2026-11-09', due: '2026-11-23', lines: [l('Folders with blind embossing', 200, 'pcs', 206, 'U19')] },
  { no: 'RE-2026-0182', customer: 'siebenfaden', date: '2026-11-10', due: '2026-11-24', lines: [l('Bottle labels Winterbock, copper foil', 25, '1,000 pcs', 10700, 'U19')] },
  { no: 'RE-2026-0183', customer: 'queller', date: '2026-11-11', due: '2026-12-11', lines: [l('Book "Ebbe, später", poems, 64 pages, thread-sewn', 400, 'pcs', 310, 'U7')] },
  { no: 'RE-2026-0184', customer: 'sundpapir', date: '2026-11-12', due: '2026-12-12', lines: [l('Notebook blocks A5, 96 pages, stitched', 2000, 'pcs', 149, 'IGL')] },
  { no: 'RE-2026-0185', customer: 'zwieback', date: '2026-11-13', due: '2026-11-27', lines: [l('Menus, 8 pages, washable', 80, 'pcs', 875, 'U19'), l('Table cards', 300, 'pcs', 100, 'U19')] },
  { no: 'RE-2026-0186', customer: 'harmsen', date: '2026-11-16', due: '2026-11-30', lines: [l('Route posters A1', 120, 'pcs', 800, 'U19')] },
  { no: 'RE-2026-0187', customer: 'kulturhaus', date: '2026-11-16', due: '2026-12-16', lines: [l('Season posters A2, two colours', 1000, 'pcs', 162, 'U19'), l('Flyers A6', 5, '1,000 pcs', 7600, 'U19')] },
  { no: 'RE-2026-0188', customer: 'treidel', date: '2026-11-18', due: '2026-12-18', lines: [l('Children\'s booklet, 24 pages', 1000, 'pcs', 148, 'U7')] },
  { no: 'RE-2026-0189', customer: 'queller', date: '2026-11-19', due: '2026-12-19', lines: [l('Dust jackets, reprint', 300, 'pcs', 150, 'U19')] },
  { no: 'RE-2026-0190', customer: 'molenfeuer', date: '2026-11-23', due: '2026-12-07', lines: [l('Brochure "90 Jahre Molenfeuer", 36 pages', 300, 'pcs', 260, 'U7')] },
  { no: 'RE-2026-0191', customer: 'siebenfaden', date: '2026-11-25', due: '2026-12-09', lines: [l('Beer mats, letterpress', 20, '1,000 pcs', 9850, 'U19'), l('Crate stickers', 10, '1,000 pcs', 13400, 'U19')] },
  { no: 'RE-2026-0192', customer: 'harmsen', date: '2026-11-27', due: '2026-12-11', lines: [l('Luggage tags with cord', 10, '1,000 pcs', 21500, 'U19'), l('On-board menus', 100, 'pcs', 850, 'U19')] },
  { no: 'RE-2026-0193', customer: 'grothe', date: '2026-12-01', due: '2026-12-15', lines: [l('Business cards, cotton board', 5, '200 pcs', 4900, 'U19')] },
  { no: 'RE-2026-0194', customer: 'queller', date: '2026-12-03', due: '2027-01-02', lines: [l('Book "Das Salz im Regal", 176 pages', 1400, 'pcs', 280, 'U7')] },
  { no: 'RE-2026-0195', customer: 'treidel', date: '2026-12-07', due: '2027-01-06', lines: [l('Exhibition posters A1', 125, 'pcs', 920, 'U19')] },
  { no: '', draft: true, customer: 'kulturhaus', date: '2026-12-08', due: '2027-01-07', lines: [l('Programme spring 2027, 64 pages', 1500, 'pcs', 184, 'U7'), l('Season posters A2, two colours', 800, 'pcs', 170, 'U19')] },
]

export type BillStatus = 'check' | 'approved' | 'ordered' | 'paid'
export interface Bill { id: string; supplier: string; no: string; date: string; due: string; net: number; vat: number; account: string; tax: Tax; status: BillStatus; text: string; via?: 'card' | 'debit'; discount?: { percent: number; until: string }; duplicateOf?: string }
const b = (id: string, supplier: string, no: string, date: string, due: string, net: number, vat: number, account: string, tax: Tax, status: BillStatus, text: string, more: Partial<Bill> = {}): Bill => ({ id, supplier, no, date, due, net, vat, account, tax, status, text, ...more })

export const bills: Bill[] = [
  b('b01', 'packhof', 'M-11/26', '2026-11-02', '2026-11-03', 150000, 28500, '4210', 'V19', 'paid', 'Workshop rent, November'),
  b('b02', 'eider', '261187', '2026-11-06', '2026-11-20', 126450, 24026, '3400', 'V19', 'paid', 'Uncoated 120 g, 18 packs'),
  b('b03', 'varmsund', 'F 40552', '2026-11-09', '2026-12-09', 318000, 0, '3425', 'IGE', 'approved', 'Book paper 90 g, cream, 1.2 t'),
  b('b04', 'setzkasten', 'INV-77120', '2026-11-10', '2026-11-10', 14900, 0, '4806', 'RC', 'paid', 'Layout software, 5 seats, November', { via: 'card' }),
  b('b05', 'clausen', '1093', '2026-11-12', '2026-11-26', 189000, 35910, '3100', 'V19', 'paid', 'Thread sewing, 1,200 books'),
  b('b06', 'fernspeed', '55-901872', '2026-11-16', '2026-11-18', 6490, 1233, '4920', 'V19', 'paid', 'Internet and telephone, November', { via: 'debit' }),
  b('b07', 'lorenz', 'L-20388', '2026-11-18', '2026-12-02', 38600, 7334, '3400', 'V19', 'paid', 'Ink black and cyan, 10 tins'),
  b('b08', 'moewe', 'KM 8821', '2026-11-20', '2026-12-04', 21480, 4081, '4730', 'V19', 'approved', '23 deliveries, 01.11. to 20.11.'),
  b('b09', 'energie', '7731-11', '2026-11-24', '2026-12-07', 20300, 3857, '4240', 'V19', 'approved', 'Electricity, November instalment', { via: 'debit' }),
  b('b10', 'petersen', '2026-318', '2026-11-25', '2026-12-09', 29000, 5510, '4955', 'V19', 'approved', 'Bookkeeping support, October'),
  b('b11', 'eider', '261254', '2026-11-26', '2026-12-10', 184200, 34998, '3400', 'V19', 'check', 'Cotton board, 12 packs'),
  b('b12', 'clausen', '1101', '2026-11-27', '2026-12-11', 94000, 17860, '3100', 'V19', 'approved', 'Perfect binding, 1,000 books'),
  b('b13', 'packhof', 'M-12/26', '2026-12-01', '2026-12-02', 150000, 28500, '4210', 'V19', 'approved', 'Workshop rent, December', { via: 'debit' }),
  b('b14', 'lorenz', 'L-20417', '2026-12-03', '2026-12-17', 51240, 9736, '3400', 'V19', 'check', 'Ink magenta and white, 12 tins', { discount: { percent: 2, until: '2026-12-13' } }),
  b('b15', 'lorenz', 'L-20417', '2026-12-03', '2026-12-17', 51240, 9736, '3400', 'V19', 'check', 'Ink magenta and white, 12 tins', { discount: { percent: 2, until: '2026-12-13' }, duplicateOf: 'b14' }),
  b('b16', 'moewe', 'KM 8907', '2026-12-07', '2026-12-21', 18820, 3576, '4730', 'V19', 'check', '19 deliveries, 21.11. to 04.12.'),
]

/** Receipts without a bill: till slips and card slips. The fuel slip waits in the inbox and is offered on bank line t26. */
export interface Receipt { id: string; date: string; text: string; net: number; vat: number; account: string; tax: Tax; paidBy: '1200' | '1730' | '1000'; status: 'inbox' | 'posted' }
export const receipts: Receipt[] = [
  { id: 'r1', date: '2026-11-06', text: 'Postage stamps', net: 4500, vat: 0, account: '4910', tax: 'none', paidBy: '1000', status: 'posted' },
  { id: 'r2', date: '2026-11-10', text: 'Diesel, van', net: 7794, vat: 1481, account: '4530', tax: 'V19', paidBy: '1200', status: 'posted' },
  { id: 'r3', date: '2026-11-17', text: 'Stamps and archive boxes', net: 7500, vat: 1425, account: '4930', tax: 'V19', paidBy: '1730', status: 'posted' },
  { id: 'r4', date: '2026-11-20', text: 'Train Kiel to Hamburg and back', net: 4000, vat: 280, account: '4660', tax: 'V7', paidBy: '1730', status: 'posted' },
  { id: 'r5', date: '2026-11-26', text: 'Diesel, van', net: 7261, vat: 1379, account: '4530', tax: 'V19', paidBy: '1200', status: 'inbox' },
]

export const payroll = { date: '2026-11-30', gross: 1148000, employer: 237636, net: 761244, wageTax: 140875 } // social security 4,835.17
export const depreciation = { date: '2026-11-30', machinery: 62000, office: 4500 }

/** What a bank line is matched with. `party` settles invoices or bills, `account` posts straight to an account. */
export type Match =
  | { kind: 'invoice'; items: { no: string; amount: number }[]; discount?: { net: number; vat: number } }
  | { kind: 'bill'; ids: string[] }
  | { kind: 'receipt'; id: string }
  | { kind: 'account'; no: string; text: string; split?: { no: string; amount: number }[] }
export type How = 'number' | 'amount' | 'rule' | 'memory' | 'balance' | 'hand'
export interface BankLine { id: string; date: string; amount: number; party: string; text: string; match?: Match; how: How; why: string; reconciled: boolean }
const t = (id: string, date: string, amount: number, party: string, text: string, how: How, why: string, match?: Match, reconciled = true): BankLine => ({ id, date, amount, party, text, how, why, reconciled, ...(match ? { match } : {}) })
const inv = (...pairs: [string, number][]): Match => ({ kind: 'invoice', items: pairs.map(([no, amount]) => ({ no: `RE-2026-${no}`, amount })) })
const acc = (no: string, text: string, split?: { no: string; amount: number }[]): Match => ({ kind: 'account', no, text, ...(split ? { split } : {}) })

/** What the bank said was on the account when it sent the last of these lines. */
export const bankBalance = 1_771_430
export const bankLines: BankLine[] = [
  t('t01', '2026-11-02', -12840, 'Kompassrose Versicherung', 'BEITRAG BETRIEBSHAFTPFLICHT 11/26', 'rule', 'Rule "Liability insurance"', acc('4360', 'Liability insurance')),
  t('t02', '2026-11-03', -178500, 'Packhof Verwaltungs GmbH', 'RG M-11/26 MIETE WERKSTATT', 'number', 'Bill M-11/26, same amount', { kind: 'bill', ids: ['b01'] }),
  t('t03', '2026-11-03', -761244, 'Sammelüberweisung', 'LOHN/GEHALT 10/26 4 POSTEN', 'balance', 'Equals wages payable for October', acc('1740', 'Wages October')),
  t('t04', '2026-11-05', -31895, 'Kartenabrechnung', 'KREDITKARTE 0932 10/26', 'balance', 'Equals the card balance of 31.10.', acc('1730', 'Card settlement October')),
  t('t05', '2026-11-06', 229670, 'Brauerei Siebenfaden GmbH', 'RE-2026-0176', 'number', 'Invoice number and amount', inv(['0176', 229670])),
  t('t06', '2026-11-10', 0, 'Finanzamt', 'UMSATZSTEUER 10/26', 'balance', 'Equals the VAT return for October', acc('1780', 'VAT October')), // the amount is October's return, filled in by rules/opening.ts
  t('t07', '2026-11-10', -140875, 'Finanzamt', 'LOHNSTEUER 10/26', 'balance', 'Equals wage tax payable for October', acc('1741', 'Wage tax October')),
  t('t08', '2026-11-10', -9275, 'Tankstelle Westring', 'KARTENZAHLUNG 10.11. 17:42', 'memory', 'Receipt of the same amount', { kind: 'receipt', id: 'r2' }),
  t('t09', '2026-11-12', 22194, 'Praxis am Alten Markt', 'Rechnung 0180 Terminkarten', 'number', 'Invoice number and amount', inv(['0180', 22194])),
  t('t10', '2026-11-16', 406980, 'Harmsen Fährdienst KG', 'RE-2026-0178', 'number', 'Invoice number and amount', inv(['0178', 406980])),
  t('t11', '2026-11-16', -47467, 'Darlehen 30-118', 'RATE 11/26', 'rule', 'Rule "Loan instalment"', acc('0630', 'Loan instalment November', [{ no: '2100', amount: 7467 }, { no: '0630', amount: 40000 }])),
  t('t12', '2026-11-16', -115000, 'Stadtkasse', 'GEWERBESTEUER 4. RATE 2026', 'rule', 'Rule "Trade tax"', acc('4320', 'Trade tax, 4th instalment')),
  t('t13', '2026-11-18', -7723, 'Fernspeed GmbH', 'RG 55-901872 VERTRAG 2210', 'number', 'Bill number and amount', { kind: 'bill', ids: ['b06'] }),
  t('t14', '2026-11-19', 518950, 'Edition Queller', 'RE-2026-0177 Deichgaengerin', 'number', 'Invoice number and amount', inv(['0177', 518950])),
  t('t15', '2026-11-19', -150476, 'Papierkontor Eider GmbH', 'RG 261187', 'number', 'Payment order of 18.11.', { kind: 'bill', ids: ['b02'] }),
  t('t16', '2026-11-23', 318325, 'Brauerei Siebenfaden GmbH', 'RE-2026-0182', 'number', 'Invoice number and amount', inv(['0182', 318325])),
  t('t17', '2026-11-24', 233240, 'Kulturhaus Kranspeicher e.V.', 'RE-2026-0187 abzgl. 2% Skonto', 'number', 'Invoice number and customer match. 47.60 less than invoiced: the 2 % discount agreed until 26.11.', { kind: 'invoice', items: [{ no: 'RE-2026-0187', amount: 238000 }], discount: { net: 4000, vat: 760 } }, false),
  t('t18', '2026-11-25', -224910, 'Buchbinderei Clausen', 'RG 1093', 'number', 'Payment order of 24.11.', { kind: 'bill', ids: ['b05'] }),
  t('t19', '2026-11-26', -483517, 'Krankenkassen, 2 Lastschriften', 'SV-BEITRAEGE 11/26', 'balance', 'Equals social security payable for November', acc('1742', 'Social security November')),
  t('t26', '2026-11-26', -8640, 'Tankstelle Westring', 'KARTENZAHLUNG 26.11. 07:18', 'amount', 'A receipt over 86.40 from the same day is in the inbox. The last 4 payments here went to 4530.', { kind: 'receipt', id: 'r5' }, false),
  t('t20', '2026-11-27', 616320, 'Museum am Treidelpfad', 'Katalog RE 2026 0179', 'number', 'Invoice number and amount', inv(['0179', 616320])),
  t('t27', '2026-11-27', 186230, 'Edition Queller', 'RE 0183 + 0189', 'number', 'Two invoices named in the text add up to the amount: 1,326.80 and 535.50.', inv(['0183', 132680], ['0189', 53550]), false),
  t('t21', '2026-11-30', 298000, 'Sundpapir ApS', 'Invoice RE-2026-0184', 'number', 'Invoice number and amount', inv(['0184', 298000])),
  t('t22', '2026-11-30', 114240, 'Harmsen Fährdienst KG', 'RE-2026-0186', 'number', 'Invoice number and amount', inv(['0186', 114240])),
  t('t28', '2026-11-30', -1290, 'Kontoführung', 'ENTGELTABSCHLUSS 11/26', 'rule', 'Rule "Bank charges", 10 times this year', acc('4970', 'Account fee November'), false),
  t('t29', '2026-11-30', 50000, 'Marten Ahlers', 'Abschlag Speisekarten', 'hand', 'The payer is not a customer and no open invoice is 500.00.', undefined, false),
  t('t23', '2026-12-01', -45934, 'Farbwerk Lorenz GmbH', 'RG L-20388', 'number', 'Payment order of 30.11.', { kind: 'bill', ids: ['b07'] }),
  t('t30', '2026-12-02', -178500, 'Packhof Verwaltungs GmbH', 'RG M-12/26 MIETE WERKSTATT', 'number', 'Bill M-12/26, same amount.', { kind: 'bill', ids: ['b13'] }, false),
  t('t31', '2026-12-03', -761244, 'Sammelüberweisung', 'LOHN/GEHALT 11/26 4 POSTEN', 'balance', 'Equals wages payable for November (1740).', acc('1740', 'Wages November'), false),
  t('t32', '2026-12-04', 357000, 'Harmsen Fährdienst KG', 'RE 2026 0129', 'amount', 'Customer and amount match RE-2026-0192. The text says 0129: two digits swapped.', inv(['0192', 357000]), false),
  t('t33', '2026-12-07', -28105, 'Kartenabrechnung', 'KREDITKARTE 0932 11/26', 'balance', 'Equals the card balance of 30.11. (1730).', acc('1730', 'Card settlement November'), false),
  t('t34', '2026-12-07', -24157, 'Energiewerk Holtenau GmbH', 'ABSCHLAG 11/26 KD 7731', 'amount', 'Supplier and amount match bill 7731-11.', { kind: 'bill', ids: ['b09'] }, false),
]
/** Payments that leave by themselves until the first week of January; Bills to pay draws them. The VAT joins once its return is filed. */
export const expected: { date: string; what: 'wageTax' | 'loan' | 'telephone' | 'social' | 'wages' | 'rent'; amount: number }[] = [
  { date: '2026-12-10', what: 'wageTax', amount: -140875 },
  { date: '2026-12-15', what: 'loan', amount: -47467 },
  { date: '2026-12-18', what: 'telephone', amount: -7723 },
  { date: '2026-12-28', what: 'social', amount: -483517 },
  { date: '2027-01-04', what: 'wages', amount: -761244 },
  { date: '2027-01-04', what: 'rent', amount: -178500 },
]
/** What the visitor chooses for t29: a part payment of RE-2026-0185 (1,190.00), 690.00 stay open. */
export const storyMatch: Match = inv(['0185', 50000])

/** How the documents in the inbox came in. `noDue`: the paper names no due date, so 14 days were taken. */
export const readings: Record<string, { from: 'mail' | 'scan'; arrived: string; noDue?: true }> = {
  b11: { from: 'mail', arrived: '2026-11-27' },
  b14: { from: 'mail', arrived: '2026-12-03' },
  b15: { from: 'scan', arrived: '2026-12-07' },
  b16: { from: 'mail', arrived: '2026-12-07', noDue: true },
}

/** What stands on the papers, in the language of whoever wrote them. */
export type Unit = 'pack' | 'tin' | 'tonne' | 'book' | 'seat' | 'hour' | 'month' | 'trip' | 'flat'
export interface PaperLine { text: string; qty: number; unit: Unit; price: number }
const p = (text: string, qty: number, unit: Unit, price: number): PaperLine => ({ text, qty, unit, price })

export const billLines: Record<string, PaperLine[]> = {
  b01: [p('Miete Werkstatt Färbergasse 14, November 2026', 1, 'month', 150000)],
  b02: [p('Offsetpapier ungestrichen 120 g, 70 x 100, 250 Bogen', 18, 'pack', 7025)],
  b03: [p('Book paper 90 g, cream, volume 1.75, sheets 70 x 100', 1.2, 'tonne', 265000)],
  b04: [p('Layout software, November 2026', 5, 'seat', 2980)],
  b05: [p('Fadenheften, 160 Seiten', 1200, 'book', 145), p('Einrichten', 1, 'flat', 15000)],
  b06: [p('Glasfaser Büro 250, 01.11. bis 30.11.2026', 1, 'month', 4990), p('Telefonie, 3 Rufnummern', 1, 'month', 1500)],
  b07: [p('Buchdruckfarbe Schwarz, 1 kg', 5, 'tin', 3860), p('Buchdruckfarbe Cyan, 1 kg', 5, 'tin', 3860)],
  b08: [p('Stadtfahrt', 22, 'trip', 920), p('Fahrt nach Eckernförde', 1, 'trip', 1240)],
  b09: [p('Abschlag Strom, November 2026', 1, 'month', 20300)],
  b10: [p('Laufende Buchführung, Oktober 2026', 4, 'hour', 7250)],
  b11: [p('Feinkarton Baumwolle 350 g, 70 x 100, 100 Bogen', 12, 'pack', 15350)],
  b12: [p('Klebebinden, 212 Seiten', 1000, 'book', 82), p('Einrichten', 1, 'flat', 12000)],
  b13: [p('Miete Werkstatt Färbergasse 14, Dezember 2026', 1, 'month', 150000)],
  b14: [p('Buchdruckfarbe Magenta, 1 kg', 8, 'tin', 4270), p('Buchdruckfarbe Deckweiß, 1 kg', 4, 'tin', 4270)],
  b15: [p('Buchdruckfarbe Magenta, 1 kg', 8, 'tin', 4270), p('Buchdruckfarbe Deckweiß, 1 kg', 4, 'tin', 4270)],
  b16: [p('Stadtfahrt', 19, 'trip', 920), p('Dieselzuschlag', 1, 'flat', 1340)],
}

/** A till slip or a ticket: amounts with their VAT inside. `tax` is the rate in percent. */
export interface Slip { shop: string; street: string; city: string; no: string; time: string; paid: 'bar' | 'Karte'; lines: { text: string; each?: string; amount: number; tax: 0 | 7 | 19 }[] }
export const slips: Record<string, Slip> = {
  r1: { shop: 'Postfiliale im Kiosk Lotsenhuus', street: 'Hafenzeile 3', city: '24103 Kiel', no: '2207', time: '16:05', paid: 'bar', lines: [{ text: 'Briefmarken Großbrief', each: '25 x 1,80', amount: 4500, tax: 0 }] },
  r2: { shop: 'Tankstelle Westring', street: 'Westring 418', city: '24118 Kiel', no: '90311', time: '17:42', paid: 'Karte', lines: [{ text: 'Diesel, Säule 3', each: '54,59 l x 1,699', amount: 9275, tax: 19 }] },
  r3: { shop: 'Schreibwaren Knudsen', street: 'Holzkoppel 12', city: '24114 Kiel', no: '1186', time: '11:26', paid: 'Karte', lines: [{ text: 'Briefmarken Großbrief', each: '25 x 1,80', amount: 4500, tax: 0 }, { text: 'Archivkarton A4', each: '3 x 14,75', amount: 4425, tax: 19 }] },
  r4: { shop: 'Reisezentrum Kiel Hbf', street: 'Sophienblatt 25', city: '24103 Kiel', no: '55-7140', time: '07:51', paid: 'Karte', lines: [{ text: 'Kiel - Hamburg und zurück', each: '1 x 42,80', amount: 4280, tax: 7 }] },
  r5: { shop: 'Tankstelle Westring', street: 'Westring 418', city: '24118 Kiel', no: '91874', time: '07:18', paid: 'Karte', lines: [{ text: 'Diesel, Säule 1', each: '50,26 l x 1,719', amount: 8640, tax: 19 }] },
}

/** An open question of the tax adviser on a November entry. The right split: 45.00 stamps on 4910 without VAT, 37.18 boxes on 4930 plus 7.07 VAT. */
export const questions = [{ on: 'r3', from: 'ines', date: '2026-12-07', text: 'Stamps carry no VAT. Which part of the 89.25 is boxes?' }]
export const splitOfR3 = [{ no: '4910', amount: 4500 }, { no: '4930', amount: 3718 }, { no: '1576', amount: 707 }]
/** Scripted answers, given 1.8 s after the visitor asks. */
export const replies: Record<string, { from: string; text: string }> = {
  t29: { from: 'jonas', text: 'Marten Ahlers runs Café Zwieback. He pays for the menus from his own account.' },
}
