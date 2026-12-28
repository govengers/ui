// Das Deutsch von Lathwork, mit denselben Schlüsseln wie messages.en.ts.
import type { en } from './messages.en'

type Same<Texts> = { [Key in keyof Texts]: Texts[Key] extends string ? string : Same<Texts[Key]> }

export const de: Same<typeof en> = {
  // A number and its word stay in one line.
  days: '{n}\u00a0Tage | {n}\u00a0Tag | {n}\u00a0Tage',
  // Behind a number that stands for itself: "3 of 6 days".
  daysAfter: 'Tage | Tag | Tage',
  // Behind "von" and "mit": "3 von 6 Tagen".
  ofDays: '{n}\u00a0Tagen | {n}\u00a0Tag | {n}\u00a0Tagen', ofDaysAfter: 'Tagen | Tag | Tagen',
  issues: '{n} Aufgaben | {n} Aufgabe | {n} Aufgaben',
  cycleNumber: 'Zyklus {number}',
  noEstimate: 'ohne Schätzung',
  on: 'am {day}',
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
    history: 'Verlauf', comment: 'Kommentar schreiben', commentSend: 'Senden', commentMissing: 'Schreib zuerst etwas.',
    waitsFor: 'Wartet auf', waitsForNone: 'Nichts. Es kann weitergehen.', holdsUp: 'Hält auf', addLink: 'Aufgabe hinzufügen, auf die sie wartet', findIssue: 'Aufgabe finden', removeLink: 'Wartet nicht mehr auf {id}',
    start: 'Beginnen', review: 'Um Prüfung bitten', approve: 'Freigeben', reopen: 'Wieder öffnen',
    copyLink: 'Link kopieren', linkCopied: 'Der Link zu {id} ist kopiert', linkFailed: 'Der Browser hat das Kopieren nicht erlaubt', delete: 'Aufgabe löschen', deleteAsk: '{id} löschen?', deleteText: '"{title}" verschwindet samt Verlauf. Gleich danach lässt es sich noch zurücknehmen.',
    age: 'Seit {days} in Arbeit. 85 von 100 Aufgaben sind nach {most} erledigt.', gone: '{id} gibt es nicht', goneText: 'Sie wurde vielleicht gelöscht, oder der Link ist beim Kopieren abgeschnitten worden.',
  },
  cycle: {
    title: {
      behind: 'In diesem Tempo sind {when} {done} von {scope} fertig', onPlan: 'In diesem Tempo sind {when} alle {scope} fertig', allDone: 'Alle {scope} sind fertig', starts: '{scope} sind geplant, die Prognose beginnt morgen',
      ahead: '{done} von {capacity} sind geplant', closed: '{done} von {scope} wurden fertig', sums: '{done} von {scope} wurden fertig', empty: 'Für Zyklus {number} ist noch nichts geplant',
    },
    about: 'Zyklus {number}, {dates}', left: 'noch\u00a0{n}\u00a0Arbeitstage | noch\u00a0{n}\u00a0Arbeitstag | noch\u00a0{n}\u00a0Arbeitstage', movedOn: '{days} gingen in Zyklus {number}',
    gone: 'Zyklus {number} gibt es nicht', goneText: 'Es läuft Zyklus {current}.', running: 'Zyklus {number} öffnen', other: 'Zyklus {number}', allTeams: 'Alle Teams', teams: 'Teams', close: 'Zyklus abschließen',
    sumsTitle: 'Von diesem Zyklus sind nur die Summen bekannt', sumsText: 'Lathwork hat die Aufgaben ab Zyklus 28. Von den Zyklen davor weiß es, was geplant war und was fertig wurde.', toFlow: 'Alle Zyklen vergleichen',
    emptyText: 'Holen Sie Aufgaben aus dem Vorrat, oder schreiben Sie die erste auf.',

    chart: 'Arbeitstage in Zyklus {number}', by: 'Tag', when: 'Wann', done: 'Fertig', forecast: 'In diesem Tempo', planned: 'Geplant', then: 'Dann', today: 'Heute', stayOpen: '{days} bleiben offen', movedOnGap: '{days} gingen weiter',
    soFar: '{done} von {scope} fertig', pace: 'nach {gone} von {n} Arbeitstagen, bei gleichmäßigem Tempo wären es {even}', full: 'in {n} Arbeitstagen',

    more: '{days} mehr als am Anfang', less: '{days} weniger als am Anfang', same: 'So viel wie am Anfang', began: 'Er begann mit {days}.',
    doneOn: 'Fertig {when}', dueOn: 'Fällig {when}', nothingDone: 'Es wurde nichts fertig.', nothingDue: 'Es ist nichts fällig.', back: 'Was sich geändert hat',

    wait: 'Was kann warten?', waitText: '{days} müssen heraus, damit der Rest {when} fertig ist. In Zyklus {number} ist Platz für {room}.', waitFull: '{days} müssen heraus, damit der Rest {when} fertig ist. Zyklus {number} ist schon voll.', waitNone: 'Es muss nichts heraus. In Zyklus {number} ist Platz für {room}.', waitEarly: 'In Zyklus {number} ist Platz für {room}.',
    waits: 'wartet auf {others}', rest: 'Dann bleiben {when} {days} offen.', restDone: 'Dann ist der Rest {when} fertig.', restNone: 'Dann ist in diesem Zyklus nichts mehr übrig.', move: 'In Zyklus {number} verschieben', toBacklogMove: 'In den Vorrat verschieben', otherWays: 'Andere Ziele',
    crowded: 'In der Woche ab {week} hätte {names} {days} von {free}.', crowdedMore: 'In der Woche ab {week} hätten {names} mehr, als passt.', nothingOpen: 'Es ist nichts mehr offen.',
    plan: 'Was geplant ist', plannedText: 'Was nicht passt, geht zurück in den Vorrat.', week: 'Woche ab {day}', outcome: 'Was daraus wurde', moved: 'Weitergegeben', nowIn: 'jetzt in Zyklus {number}', nowBacklog: 'jetzt im Vorrat',
    byTeam: 'Nach Team', openNow: 'Übrig', room: 'Wer noch Platz hat', roomText: '{days} sind in diesem Zyklus frei.', roomNone: 'In diesem Zyklus ist nichts frei.', roomOver: '{days} mehr, als passt.', roomMeter: '{name} in Zyklus {number}', toWorkload: 'Nach Wochen planen',

    closeAsk: 'Zyklus {number} mit {issues} offen abschließen? | Zyklus {number} mit {issues} offen abschließen? | Zyklus {number} mit {issues} offen abschließen?', closeAskDone: 'Zyklus {number} abschließen?', closeText: '{done} von {scope} werden als fertig festgehalten. Was angehakt ist, geht in Zyklus {next}, der Rest in den Vorrat.', closeTextDone: 'Alle {scope} werden als fertig festgehalten, und Zyklus {next} beginnt.',
    closeCancel: 'Weiterlaufen lassen', closeTable: 'Offene Aufgaben von Zyklus {number}', spare: 'Passt, {days} bleiben frei.', exact: 'Passt genau.',
  },
  flow: {
    title: 'Die Hälfte der Aufgaben ist in {half} fertig, 85 von 100 in {most}', few: 'Bisher sind {issues} fertig', none: 'Es ist noch nichts fertig', noneText: 'Nach {n} fertigen Aufgaben steht hier, wie lange eine dauert und welche offene länger braucht.',
    since: '{issues} fertig seit {day}', teams: 'Teams', allTeams: 'Alle Teams',
    label: 'Arbeitstage, bis eine Aufgabe fertig ist', axis: 'Arbeitstage', counted: 'Fertig', open: 'Jetzt offen', half: 'Die Hälfte in {days}', most: '85 von 100 in {days}', tooFew: 'Zu wenige fertige Aufgaben für eine Aussage ({n} von {enough}).',
    late: 'Seit mehr als {days} offen', lateText: '85 von 100 Aufgaben waren bis dahin fertig.', lateNone: 'Im Moment dauert nichts so lange.', took: 'Aufgaben von {days}', back: 'Was zu lange dauert', planned: '{days} geplant', doing: 'in Arbeit', review: 'zur Prüfung bei {name}',
    cycles: 'Alle Teams schaffen {days} im Zyklus', cyclesText: 'Im Durchschnitt der letzten drei', chart: 'Fertige und nicht fertige Tage je Zyklus', done: 'Fertig', left: 'Nicht fertig', average: 'Durchschnitt', toCycle: 'Zyklus {number} öffnen',
  },
}
