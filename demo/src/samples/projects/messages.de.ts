// Das Deutsch von Lathwork, mit denselben Schlüsseln wie messages.en.ts.
import type { en } from './messages.en'

type Same<Texts> = { [Key in keyof Texts]: Texts[Key] extends string ? string : Same<Texts[Key]> }

export const de: Same<typeof en> = {
  days: '{n} Tage | {n} Tag | {n} Tage',
  issues: '{n} Aufgaben | {n} Aufgabe | {n} Aufgaben',
  cycleNumber: 'Zyklus {number}',
  noEstimate: 'ohne Schätzung',
  support: 'Support',
  numbers: { 0: 'Nichts', 1: 'Eine', 2: 'Zwei', 3: 'Drei', 4: 'Vier', 5: 'Fünf', 6: 'Sechs', 7: 'Sieben', 8: 'Acht', 9: 'Neun' },
  teams: { FW: 'Firmware', HW: 'Hardware', APP: 'App' },

  nav: {
    today: 'Heute', issues: 'Aufgaben', issue: 'Aufgabe', cycle: 'Zyklus', timeline: 'Zeitplan', workload: 'Auslastung', flow: 'Durchlauf', projects: 'Projekte',
    goTo: 'Zu {area}',
  },
  frame: {
    search: 'Aufgaben, Projekte und Personen suchen', newIssue: 'Neue Aufgabe', issues: 'Aufgaben', projects: 'Projekte', people: 'Personen',
    light: 'Helles Design', dark: 'Dunkles Design', shortcuts: 'Tastenkürzel', company: 'Lindgrat Regeltechnik',
  },

  marks: {
    triage: 'Eingang', backlog: 'Vorrat', todo: 'Zu tun', doing: 'In Arbeit', review: 'In Prüfung', done: 'Erledigt', cancelled: 'Abgelehnt',
    urgent: 'Dringend', high: 'Hoch', medium: 'Mittel', low: 'Niedrig', none: 'Ohne Priorität',
    onTrack: 'Im Plan', atRisk: 'Gefährdet', offTrack: 'Nicht im Plan',
    phaseDone: 'Fertig', phaseRunning: 'Läuft', phasePlanned: 'Geplant', phaseBooked: 'Gebucht', phaseConflict: 'Zu spät',
    requestReview: 'Prüfung', requestDates: 'Neuer Termin', requestReport: 'Meldung', requestQuestion: 'Frage',
    blocked: 'Blockiert',
  },

  fields: {
    title: 'Titel', team: 'Team', project: 'Projekt', person: 'Person', days: 'Tage', cycle: 'Zyklus', priority: 'Priorität', status: 'Status', due: 'Fällig', text: 'Beschreibung', reviewer: 'Prüfung durch',
    noProject: 'Kein Projekt', nobody: 'Niemand', noCycle: 'Vorrat',
  },
  newIssue: {
    title: 'Neue Aufgabe', create: 'Aufgabe anlegen', another: 'Noch eine anlegen', textHint: 'Was falsch oder gewünscht ist und woran man merkt, dass es fertig ist.', plan: 'Ohne Zyklus kommt sie in den Vorrat.',
  },

  did: {
    created: '"{title}" ist angelegt', deleted: '{id} ist gelöscht', changed: '{id} ist geändert', commented: 'Dein Kommentar steht bei {id}',
    status: '{id} ist jetzt "{to}"', inReview: '{id} ist in Prüfung', done: '{id} ist erledigt', assigned: '{id} geht an {name}', unassigned: '{id} gehört jetzt niemandem',
    toCycle: '{id} ist jetzt in Zyklus {number}', toBacklog: '{id} liegt jetzt im Vorrat', estimated: '{id}: {days}', priority: '{id}: Priorität {to}', due: '{id} ist fällig: {day}', noDue: '{id} hat keinen Termin mehr',
    project: '{id} gehört zu {name}', noProject: '{id} gehört zu keinem Projekt mehr', taskDone: 'Abgehakt: {text}', taskOpen: 'Wieder offen: {text}',
    approved: '{id} ist freigegeben', sentBack: '{id} geht zurück an {name}', accepted: '{id} geht an {name}, Zyklus {number}', declined: '{id} ist abgelehnt',
    datesMoved: '{phase} ist jetzt am {dates}', datesKept: '{phase} behält den Termin',
    phaseMoved: '{phase} ist jetzt {dates}', linked: '{phase} beginnt nach {other}', unlinked: '{phase} wartet nicht mehr auf {other}', signed: 'Du hast "{gate}" unterschrieben', noted: 'Deine Notiz steht bei {project}',
    planned: '{id} geht an {name}', unplanned: '{id} ist nicht mehr eingeplant', balanced: '{n} Aufgaben verschoben | {n} Aufgabe verschoben | {n} Aufgaben verschoben', closed: 'Zyklus {number} ist abgeschlossen',
  },
  refused: {
    waits: 'Die Aufgabe {issue} wartet auf {others}. Erledige das zuerst oder entferne die Verknüpfung.',
    otherTeam: '{person} gehört nicht zum Team {team}.',
    circle: '{other} wartet schon auf {issue}.',
    notInReview: '{issue} ist nicht mehr in Prüfung.',
    notInTriage: '{issue} wurde schon angenommen.',
    answered: 'Dieser Terminwunsch wurde schon beantwortet.',
    phaseDone: 'Die Phase "{phase}" ist fertig und behält ihren Termin.',
    phaseBooked: 'Die Phase "{phase}" ist gebucht und zieht nicht mit.',
    phaseCircle: 'Die Phase "{other}" kommt schon nach "{phase}".',
    gateNotReady: 'Für "{gate}" ist noch nicht alles erfüllt.',
    notASigner: 'Das Tor "{gate}" unterschreiben andere.',
    cycleClosed: 'Zyklus {cycle} ist abgeschlossen.',
  },
  change: {
    created: 'hat sie angelegt', accepted: 'hat sie angenommen: {name}, {days}, {cycle}',
    status: 'hat sie von {from} nach {to} verschoben', review: 'hat {name} um eine Prüfung gebeten', assignee: 'hat sie {name} gegeben', assigneeNone: 'hat sie allen abgenommen',
    estimate: 'hat {days} geschätzt', estimateNone: 'hat die Schätzung entfernt', priority: 'hat die Priorität auf {to} gesetzt',
    cycle: 'hat sie verschoben: {from}, dann {to}', cycleInto: 'hat sie aufgenommen: {to}', noCycle: 'Vorrat', week: 'hat sie für die Woche ab {day} geplant', weekNone: 'hat sie aus der Woche genommen',
    project: 'hat sie in {name} eingeordnet', projectNone: 'hat sie aus dem Projekt genommen', due: 'hat den Termin auf {day} gesetzt', dueNone: 'hat den Termin entfernt',
    title: 'hat sie umbenannt, sie hieß "{from}"', text: 'hat die Beschreibung geändert', labels: 'hat die Schlagworte geändert', waits: 'hat sie als blockiert durch {issue} markiert', unlinked: 'hat die Verknüpfung zu {issue} entfernt',
    taskDone: 'hat "{text}" abgehakt', taskOpen: 'hat "{text}" wieder geöffnet',
  },

  today: {
    waiting: '{number} Dinge warten auf dich', waitingOne: 'Eine Sache wartet auf dich', waitingNone: 'Nichts wartet auf dich',
    waitingHead: 'Wartet auf dich', workHead: 'Deine Arbeit bis {day}', blockedHead: 'Blockiert in {team}', blockedOwn: 'Blockiert',
    review: '{name} bittet um deine Prüfung', dates: '{name} möchte {phase} verschieben', report: '{name} meldet ein Problem', question: '{name} hat eine Frage',
    waitsFor: '{issue} wartet auf {others}', from: '{issue} von {name}',
    back: 'Zurück zu Heute', list: 'Was auf dich wartet, und deine Arbeit', pane: 'Der gewählte Eintrag', nextKey: 'Nächster Eintrag', previousKey: 'Voriger Eintrag', due: 'fällig: {day}',
    emptyTitle: 'Noch ist nichts geplant', emptyText: 'Hier stehen Anfragen von Kolleginnen und Kollegen und deine eigenen Aufgaben, sobald es welche gibt.',
  },
  request: {
    word: 'Kommentar schreiben', wordTo: 'Ein Wort an {name}', answer: '{name} antworten',
    approve: 'Freigeben', changes: 'Änderungen erbitten', changesMissing: 'Schreib, was fehlt. {name} bekommt es mit der Aufgabe.',
    accept: 'Termin annehmen', keep: 'Alten Termin behalten', keepMissing: 'Schreib, warum der Termin bleibt. {name} plant mit deiner Antwort.',
    takeIn: 'Annehmen', decline: 'Ablehnen', declineMissing: 'Schreib den Grund, der Support gibt ihn weiter.', plan: 'Wer sie übernimmt, und wann',
    free: '{name}, {days} frei', full: '{name}, nichts frei', away: '{name}, abwesend',
    answerSend: 'Antwort senden', answerMissing: 'Schreib zuerst die Antwort.',
    datesTitle: '{phase}: {after} statt {before}', now: 'Jetzt', asked: 'Gewünscht',
    slackDays: '{n} Arbeitstage | {n} Arbeitstag | {n} Arbeitstage', slackNone: 'keine', slack: 'Luft vor "{phase}": {before}, dann {after}.',
    conflict: '"{phase}" würde {days} zu früh beginnen.', moves: '{names} zieht mit. | {names} zieht mit. | {names} ziehen mit.', otherwise: 'Sonst verschiebt sich nichts.',
  },
  issue: {
    open: 'Ganze Seite öffnen', done: '{done} von {all} erledigt', noText: 'Noch keine Beschreibung.', write: 'Schreiben', edit: 'Bearbeiten', save: 'Speichern', cancel: 'Abbrechen', plan: 'Planung',
    textHint: 'Markdown. Eine Zeile, die mit "- [ ]" beginnt, wird ein Kästchen zum Abhaken.',
    history: 'Verlauf', comment: 'Kommentar schreiben', commentSend: 'Senden', commentMissing: 'Schreib zuerst etwas.', earlier: '{n} frühere Einträge zeigen | {n} früheren Eintrag zeigen | {n} frühere Einträge zeigen',
    waitsFor: 'Wartet auf', waitsForNone: 'Nichts. Es kann weitergehen.', holdsUp: 'Hält auf', addLink: 'Aufgabe hinzufügen, auf die sie wartet', findIssue: 'Aufgabe finden', removeLink: 'Wartet nicht mehr auf {id}',
    start: 'Beginnen', review: 'Um Prüfung bitten', approve: 'Freigeben', reopen: 'Wieder öffnen',
    copyLink: 'Link kopieren', linkCopied: 'Der Link zu {id} ist kopiert', linkFailed: 'Der Browser hat das Kopieren nicht erlaubt', delete: 'Aufgabe löschen', deleteAsk: '{id} löschen?', deleteText: '"{title}" verschwindet samt Verlauf. Gleich danach lässt es sich noch zurücknehmen.',
    age: 'Seit {days} in Arbeit. 85 von 100 Aufgaben sind nach {most} erledigt.', gone: '{id} gibt es nicht', goneText: 'Sie wurde vielleicht gelöscht, oder der Link ist beim Kopieren abgeschnitten worden.',
  },
}
