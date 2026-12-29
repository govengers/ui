// Whom an invoice is for: the short form beside the invoice.
const en = {
  new: 'New customer',
  edit: 'Customer',
  name: 'Name', street: 'Street and number', zip: 'Postcode', city: 'Town', country: 'Country',
  vatId: 'VAT ID', vatIdHint: 'With it the invoice has no VAT.',
  mail: 'Mail for invoices', mailHint: 'Invoices and reminders go there.',
  days: 'Days to pay', percent: 'Discount', within: 'Within, days',
  add: 'Add customer', save: 'Save', change: 'Edit',
  added: '{customer} is a customer now', changed: '{customer} is changed',
}

const de: typeof en = {
  new: 'Neuer Kunde',
  edit: 'Kunde',
  name: 'Name', street: 'Straße und Nummer', zip: 'PLZ', city: 'Ort', country: 'Land',
  vatId: 'USt-IdNr.', vatIdHint: 'Mit ihr steht keine USt auf der Rechnung.',
  mail: 'Mail für Rechnungen', mailHint: 'Rechnungen und Mahnungen gehen dorthin.',
  days: 'Zahlungsziel, Tage', percent: 'Skonto', within: 'Innerhalb, Tage',
  add: 'Kunden anlegen', save: 'Speichern', change: 'Bearbeiten',
  added: '{customer} ist jetzt Kunde', changed: '{customer} ist geändert',
}

export const customer = { en, de }
