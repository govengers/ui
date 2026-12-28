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
  thisWeek: 'diese Woche', nextWeek: 'nächste Woche', weekOf: 'in der Woche ab {day}',
  support: 'Support',
  numbers: { 0: 'Nichts', 1: 'Eine', 2: 'Zwei', 3: 'Drei', 4: 'Vier', 5: 'Fünf', 6: 'Sechs', 7: 'Sieben', 8: 'Acht', 9: 'Neun' },
  teams: { FW: 'Firmware', HW: 'Hardware', APP: 'App' },

  nav: {
    today: 'Heute', issues: 'Aufgaben', issue: 'Aufgabe', cycle: 'Zyklus', timeline: 'Zeitplan', workload: 'Auslastung', flow: 'Durchlaufzeit', projects: 'Projekte',
    goTo: 'Zu {area}',
  },
  frame: {
    search: 'Aufgaben, Projekte und Personen suchen', newIssue: 'Neue Aufgabe', issues: 'Aufgaben', projects: 'Projekte', people: 'Personen',
    light: 'Helles Design', dark: 'Dunkles Design', look: 'Aussehen', shortcuts: 'Tastenkürzel', company: 'Lindgrat Regeltechnik',
  },

  marks: {
    triage: 'Eingang', backlog: 'Backlog', todo: 'Zu tun', doing: 'In Arbeit', review: 'Im Review', done: 'Erledigt', cancelled: 'Abgelehnt',
    urgent: 'Dringend', high: 'Hoch', medium: 'Mittel', low: 'Niedrig', none: 'Ohne Priorität',
    onTrack: 'Im Plan', atRisk: 'Gefährdet', offTrack: 'Nicht im Plan',
    phaseDone: 'Fertig', phaseRunning: 'Läuft', phasePlanned: 'Geplant', phaseBooked: 'Gebucht',
    requestReview: 'Review', requestDates: 'Neuer Termin', requestReport: 'Meldung', requestQuestion: 'Frage',
    blocked: 'Blockiert',
  },

  fields: {
    title: 'Titel', team: 'Team', project: 'Projekt', person: 'Person', days: 'Tage', cycle: 'Zyklus', priority: 'Priorität', status: 'Status', due: 'Fällig', text: 'Beschreibung', reviewer: 'Review durch',
    noProject: 'Kein Projekt', nobody: 'Niemand', noCycle: 'Backlog', noDue: 'Kein Termin', noDays: 'Keine Schätzung', noLabels: 'Keine Labels', labels: 'Labels', issue: 'Aufgabe', id: 'Nummer', age: 'Begonnen', reported: 'Gemeldet',
  },
  choose: {
    of: '{field} von {id}', free: '{days} frei', full: 'nichts frei', over: '{days} zu viel', away: 'abwesend', onlyTeam: 'Nimmt nur Aufgaben von {team}',
    planned: 'Geplant in {cycle}', fill: '{days} von {all}', fillWith: '{days} von {all}, damit {then}', otherDay: 'Anderer Tag', daysWrong: 'Halbe Tage bis 20, etwa 1,5.',
    dueOn: 'Fällig: {day}', reviewBy: 'Review durch {name}',
  },
  standing: {
    waits: 'Wartet auf {others}', waitsLong: 'Seit {days} in Arbeit, wartet auf {others}', holds: '{others} wartet darauf | {others} wartet darauf | {others} warten darauf',
    holdsShort: '{n} warten darauf | {n} wartet darauf | {n} warten darauf',
    holdsLong: 'Seit {days} in Arbeit, {others} wartet darauf | Seit {days} in Arbeit, {others} wartet darauf | Seit {days} in Arbeit, {others} warten darauf',
    long: 'Seit {days} in Arbeit', already: 'schon {days}', yours: 'Wartet auf dein Review', reviews: '{name} prüft sie', reviewLong: '{review}, begonnen vor {days}',
    triage: 'Noch hat sie niemand angenommen', backlog: 'Noch in keinem Zyklus', todo: 'Kann beginnen', begunToday: 'Heute begonnen', done: 'Erledigt: {day}, nach {days}', cancelled: 'Abgelehnt',
  },
  board: {
    stuck: 'Eine Aufgabe wartet auf {id} | Eine Aufgabe wartet auf {id} | {number} Aufgaben warten auf {id}', clear: 'Nichts hängt fest', room: '{days} passen noch in Zyklus {number}', roomOver: 'Zyklus {number} hat {days} zu viel', roomNone: 'Zyklus {number} ist voll',
    backlog: '{days} Arbeit sind in keinem Zyklus', backlogNone: 'Alle Arbeit ist in einem Zyklus', reported: '{number} Meldungen warten auf Antwort | {number} Meldung wartet auf Antwort | {number} Meldungen warten auf Antwort', reportedNone: 'Jede Meldung ist beantwortet', open: '{days} Arbeit sind offen', openNone: 'Nichts ist offen',
    tabs: 'Welche Aufgaben', cycle: 'Zyklus {number}', thisCycle: 'Dieser Zyklus', nextCycle: 'Nächster Zyklus', backlogTab: 'Backlog', triage: 'Eingang', all: 'Alle offenen', layout: 'Ansicht', board: 'Board', list: 'Liste', label: 'Aufgaben nach Status',
    search: 'Aufgaben suchen', noun: 'Aufgaben | Aufgabe | Aufgaben', attention: 'Fällt auf', waits: 'Wartet auf andere', holds: 'Andere warten darauf', long: 'Dauert länger als üblich', due: 'Heute oder früher fällig',
    dueFact: 'Fällig: {day}', none: { todo: 'Nichts mehr zu beginnen.', doing: 'Niemand arbeitet an etwas.', review: 'Nichts im Review.', done: 'Noch nichts erledigt.' },
    empty: { cycle: 'Zyklus {number} hat noch keine Aufgaben', backlog: 'Das Backlog ist leer', triage: 'Keine Meldung wartet', open: 'Nichts ist offen' },
    emptyText: { cycle: 'Hol welche aus dem Backlog oder schreib eine neue.', backlog: 'Neue Meldungen kommen im Eingang an.', triage: 'Was Kunden melden, steht hier, bis es jemand annimmt.', open: 'Schreib die erste Aufgabe, um zu beginnen.' },
    toBacklog: 'Backlog öffnen', groupBy: 'Gruppieren nach', byNone: 'Nichts', by: { status: 'Nach Status', assignee: 'Nach Person', project: 'Nach Projekt', priority: 'Nach Priorität', cycle: 'Nach Zyklus', none: 'Ohne Gruppen' }, selected: '{words}, {days}', more: 'Weitere Aktionen',
    set: { cycle: 'In einen Zyklus', status: 'Status', assignee: 'Person', priority: 'Priorität' }, deleteMany: '{n} Aufgaben löschen | {n} Aufgabe löschen | {n} Aufgaben löschen',
    newIn: 'Neue Aufgabe in {group}', newTitle: 'Titel der neuen Aufgabe', openPage: 'Seite der Aufgabe öffnen', next: 'Nächste Aufgabe', previous: 'Vorige Aufgabe', toList: 'Als Liste zeigen', toBoard: 'Als Board zeigen', tick: 'Aufgabe ankreuzen',
  },
  newIssue: {
    title: 'Neue Aufgabe', create: 'Aufgabe anlegen', another: 'Noch eine anlegen', textHint: 'Was falsch oder gewünscht ist und woran man merkt, dass es fertig ist.', plan: 'Ohne Zyklus kommt sie ins Backlog.',
  },

  did: {
    created: '„{title}“ ist angelegt', deleted: '{id} ist gelöscht', deletedMany: '{n} Aufgaben sind gelöscht | {n} Aufgabe ist gelöscht | {n} Aufgaben sind gelöscht', changed: '{id} ist geändert | {id} ist geändert | {id} sind geändert', commented: 'Dein Kommentar steht bei {id}',
    status: '{id} ist jetzt „{to}“ | {id} ist jetzt „{to}“ | {id} sind jetzt „{to}“', inReview: '{id} ist im Review | {id} ist im Review | {id} sind im Review', done: '{id} ist erledigt | {id} ist erledigt | {id} sind erledigt', assigned: '{id} geht an {name} | {id} geht an {name} | {id} gehen an {name}', unassigned: '{id} gehört jetzt niemandem | {id} gehört jetzt niemandem | {id} gehören jetzt niemandem',
    toCycle: '{id} ist jetzt in Zyklus {number} | {id} ist jetzt in Zyklus {number} | {id} sind jetzt in Zyklus {number}', toBacklog: '{id} liegt jetzt im Backlog | {id} liegt jetzt im Backlog | {id} liegen jetzt im Backlog', estimated: '{id}: {days}', priority: '{id}: Priorität {to}', due: '{id} ist fällig: {day} | {id} ist fällig: {day} | {id} sind fällig: {day}', noDue: '{id} hat keinen Termin mehr | {id} hat keinen Termin mehr | {id} haben keinen Termin mehr',
    project: '{id} gehört zu {name} | {id} gehört zu {name} | {id} gehören zu {name}', noProject: '{id} gehört zu keinem Projekt mehr | {id} gehört zu keinem Projekt mehr | {id} gehören zu keinem Projekt mehr', taskDone: 'Abgehakt: {text}', taskOpen: 'Wieder offen: {text}',
    approved: '{id} ist freigegeben', sentBack: '{id} geht zurück an {name}', accepted: '{id} geht an {name}, Zyklus {number}', declined: '{id} ist abgelehnt',
    datesMoved: '{phase} ist jetzt am {dates}', datesKept: '{phase} behält den Termin',
    phaseMoved: '{phase} ist jetzt {dates}', linked: '{phase} beginnt nach {other}', waits: '{phase} wartet jetzt auf {other}', unlinked: '{phase} wartet nicht mehr auf {other}', signed: 'Du hast „{gate}“ unterschrieben', noted: 'Deine Notiz steht bei {project}',
    phaseCreated: '{phase} steht im Plan von {project}', phaseRenamed: 'Sie heißt jetzt {phase}', phaseDone: '{phase} ist fertig', phaseOpen: '{phase} ist noch nicht fertig', phaseDeleted: '{phase} ist aus dem Plan',
    planned: '{id} geht an {name}', plannedWeek: '{id} ist {week} geplant', plannedBoth: '{id} geht {week} an {name}', unplanned: '{id} ist wieder im Backlog', balanced: '{n} Aufgaben verschoben | {n} Aufgabe verschoben | {n} Aufgaben verschoben', closed: 'Zyklus {number} ist abgeschlossen',
  },
  refused: {
    waits: 'Die Aufgabe {issue} wartet auf {others}. Erledige das zuerst oder entferne die Verknüpfung.',
    otherTeam: '{person} gehört nicht zum Team {team}.',
    circle: '{other} wartet schon auf {issue}.',
    notInReview: '{issue} ist nicht mehr im Review.',
    notInTriage: '{issue} wurde schon angenommen.',
    answered: 'Dieser Terminwunsch wurde schon beantwortet.',
    phaseDone: 'Die Phase „{phase}“ ist fertig und behält ihren Termin.',
    phaseBooked: 'Die Phase „{phase}“ ist gebucht und zieht nicht mit.',
    phaseCircle: 'Die Phase „{other}“ kommt schon nach „{phase}“.',
    gateNotReady: 'Für „{gate}“ ist noch nicht alles erfüllt.',
    notASigner: 'Das Gate „{gate}“ unterschreiben andere.',
    gateSigned: '„{gate}“ haben alle unterschrieben. Der Tag steht.',
    afterGate: '„{gate}“ ist ein Gate. Eine Phase beginnt nach einer anderen Phase.',
    cycleClosed: 'Zyklus {cycle} ist abgeschlossen.',
  },
  change: {
    created: 'hat sie angelegt', accepted: 'hat sie angenommen: {name}, {days}, {cycle}',
    status: 'hat sie von {from} nach {to} verschoben', review: 'hat {name} um ein Review gebeten', assignee: 'hat sie {name} gegeben', assigneeNone: 'hat sie allen abgenommen',
    estimate: 'hat {days} geschätzt', estimateNone: 'hat die Schätzung entfernt', priority: 'hat die Priorität auf {to} gesetzt',
    cycle: 'hat sie verschoben: {from}, dann {to}', cycleInto: 'hat sie aufgenommen: {to}', noCycle: 'Backlog', week: 'hat sie für die Woche ab {day} geplant', weekNone: 'hat sie aus der Woche genommen',
    project: 'hat sie in {name} eingeordnet', projectNone: 'hat sie aus dem Projekt genommen', due: 'hat den Termin auf {day} gesetzt', dueNone: 'hat den Termin entfernt',
    title: 'hat sie umbenannt, sie hieß „{from}“', text: 'hat die Beschreibung geändert', labels: 'hat die Labels geändert', waits: 'hat sie als blockiert durch {issue} markiert', unlinked: 'hat die Verknüpfung zu {issue} entfernt',
    taskDone: 'hat „{text}“ abgehakt', taskOpen: 'hat „{text}“ wieder geöffnet',
  },

  today: {
    waiting: '{number} Dinge warten auf dich', waitingOne: 'Eine Sache wartet auf dich', waitingNone: 'Nichts wartet auf dich',
    waitingHead: 'Wartet auf dich', workHead: 'Deine Arbeit bis {day}', blockedHead: 'Blockiert in {team}', blockedOwn: 'Blockiert',
    review: '{name} bittet um dein Review', dates: '{name} möchte {phase} verschieben', report: '{name} meldet ein Problem', question: '{name} hat eine Frage',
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
    slackDays: '{n} Arbeitstage | {n} Arbeitstag | {n} Arbeitstage', slackNone: 'keiner', slack: 'Puffer vor „{phase}“: {before}, dann {after}.',
    conflict: '„{phase}“ würde {days} zu früh beginnen.', moves: '{names} zieht mit. | {names} zieht mit. | {names} ziehen mit.', otherwise: 'Sonst verschiebt sich nichts.',
  },
  issue: {
    open: 'Ganze Seite öffnen', done: '{done} von {all} erledigt', rolled: 'kam aus Zyklus {number}', noText: 'Noch keine Beschreibung.', write: 'Schreiben', edit: 'Bearbeiten', save: 'Speichern', cancel: 'Abbrechen', plan: 'Planung', planOf: 'Planung von {id}',
    history: 'Verlauf', comment: 'Kommentar schreiben',
    waitsFor: 'Wartet auf', waitsForNone: 'Nichts. Es kann weitergehen.', holdsUp: 'Hält auf', addLink: 'Aufgabe hinzufügen, auf die sie wartet', findIssue: 'Aufgabe finden', removeLink: 'Wartet nicht mehr auf {id}',
    takeIn: 'Annehmen', start: 'Beginnen', review: 'Um Review bitten', approve: 'Freigeben', reopen: 'Wieder öffnen', stillWaits: '{id} wartet auf {others}.', startAnyway: 'Trotzdem beginnen',
    copyId: 'Nummer kopieren', copyLink: 'Link kopieren', linkCopied: 'Der Link zu {id} ist kopiert', linkFailed: 'Der Browser hat das Kopieren nicht erlaubt', delete: 'Aufgabe löschen',
    age: 'Schon {days}, während 85 von 100 Aufgaben nach {most} erledigt sind.', gone: '{id} gibt es nicht', goneText: 'Sie wurde vielleicht gelöscht, oder der Link ist beim Kopieren abgeschnitten worden.',
  },
  cycle: {
    title: {
      behind: 'In diesem Tempo sind {when} {done} von {scope} fertig', onPlan: 'In diesem Tempo sind {when} alle {scope} fertig', allDone: 'Alle {scope} sind fertig', starts: '{scope} sind geplant, die Prognose beginnt morgen',
      ahead: '{done} von {capacity} sind geplant', closed: '{done} von {scope} wurden fertig', sums: '{done} von {scope} wurden fertig', empty: 'Für Zyklus {number} ist noch nichts geplant',
    },
    about: 'Zyklus {number}, {dates}', left: 'noch\u00a0{n}\u00a0Arbeitstage | noch\u00a0{n}\u00a0Arbeitstag | noch\u00a0{n}\u00a0Arbeitstage', movedOn: '{days} gingen in Zyklus {number}',
    gone: 'Zyklus {number} gibt es nicht', goneText: 'Es läuft Zyklus {current}.', running: 'Zyklus {number} öffnen', other: 'Zyklus {number}', allTeams: 'Alle Teams', teams: 'Teams', close: 'Zyklus abschließen',
    sumsTitle: 'Von diesem Zyklus sind nur die Summen bekannt', sumsText: 'Lathwork hat die Aufgaben ab Zyklus 28. Von den Zyklen davor weiß es, was geplant war und was fertig wurde.', toFlow: 'Alle Zyklen vergleichen',
    emptyText: 'Hol Aufgaben aus dem Backlog oder schreib die erste auf.',

    chart: 'Arbeitstage in Zyklus {number}', by: 'Tag', when: 'Wann', done: 'Fertig', forecast: 'In diesem Tempo', planned: 'Geplant', then: 'Dann', today: 'Heute', stayOpen: '{days} bleiben\u00a0offen', movedOnGap: '{days} verschoben',
    soFar: '{done} von {scope} fertig', pace: 'nach {gone} von {n} Arbeitstagen, gleichmäßig wären es\u00a0{even}', full: 'in {n} Arbeitstagen',

    more: '{days} mehr als am Anfang', less: '{days} weniger als am Anfang', same: 'So viel wie am Anfang', began: 'Er begann mit {days}.',
    doneOn: 'Fertig {when}', dueOn: 'Fällig {when}', nothingDone: 'Es wurde nichts fertig.', nothingDue: 'Es ist nichts fällig.', back: 'Was sich geändert hat',

    wait: 'Was kann warten?', waitText: '{days} müssen heraus, damit der Rest {when} fertig ist. In Zyklus {number} ist Platz für {room}.', waitFull: '{days} müssen heraus, damit der Rest {when} fertig ist. Zyklus {number} ist schon voll.', waitNone: 'Es muss nichts heraus. In Zyklus {number} ist Platz für {room}.', waitEarly: 'In Zyklus {number} ist Platz für {room}.',
    waits: 'wartet auf {others}', rest: 'Dann bleiben {when} {days} offen.', restDone: 'Dann ist der Rest {when} fertig.', restNone: 'Dann ist in diesem Zyklus nichts mehr übrig.', move: 'In Zyklus {number} verschieben', toBacklogMove: 'Ins Backlog verschieben', otherWays: 'Andere Ziele', later: 'Später',
    crowded: 'In der Woche ab {week} hätte {names} {days} von {free}.', crowdedMore: 'In der Woche ab {week} hätten {names} mehr, als passt.', nothingOpen: 'Es ist nichts mehr offen.',
    plan: 'Was geplant ist', plannedText: 'Was nicht passt, geht zurück ins Backlog.', week: 'Woche ab {day}', outcome: 'Was daraus wurde', moved: 'Verschoben', nowIn: 'jetzt in Zyklus {number}', nowBacklog: 'jetzt im Backlog',
    byTeam: 'Nach Team', openNow: 'Übrig', room: 'Wer noch Platz hat', roomText: '{days} sind in diesem Zyklus frei.', roomNone: 'In diesem Zyklus ist nichts frei.', roomOver: '{days} mehr, als passt.', roomMeter: '{name} in Zyklus {number}', toWorkload: 'Nach Wochen planen',

    closeAsk: 'Zyklus {number} abschließen, obwohl {issues} offen sind? | Zyklus {number} abschließen, obwohl {issues} offen ist? | Zyklus {number} abschließen, obwohl {issues} offen sind?', closeAskDone: 'Zyklus {number} abschließen?', closeText: '{done} von {scope} werden als fertig festgehalten. Was angehakt ist, geht in Zyklus {next}, der Rest ins Backlog.', closeTextDone: 'Alle {scope} werden als fertig festgehalten, und Zyklus {next} beginnt.',
    closeCancel: 'Weiterlaufen lassen', closeTable: 'Offene Aufgaben von Zyklus {number}', spare: 'Passt, {days} bleiben frei.', exact: 'Passt genau.',
  },
  flow: {
    title: 'Die Hälfte der Aufgaben ist in {half} fertig, 85 von 100 in {most}', few: 'Bisher sind {issues} fertig', none: 'Es ist noch nichts fertig', noneText: 'Nach {n} fertigen Aufgaben steht hier, wie lange eine dauert und welche offene länger braucht.',
    since: '{issues} fertig seit {day}', teams: 'Teams', allTeams: 'Alle Teams',
    label: 'Arbeitstage, bis eine Aufgabe fertig ist', axis: 'Arbeitstage', counted: 'Fertig', open: 'Jetzt offen', half: 'Die Hälfte in {days}', most: '85 von 100 in {days}', tooFew: 'Zu wenige fertige Aufgaben für eine Aussage ({n} von {enough}).',
    late: 'Seit mehr als {days} offen', lateText: '85 von 100 Aufgaben waren bis dahin fertig.', lateNone: 'Im Moment dauert nichts so lange.', took: 'Aufgaben von {days}', back: 'Was zu lange dauert', planned: '{days} geplant', doing: 'in Arbeit', review: 'im Review bei {name}',
    cycles: 'Alle Teams schaffen {days} im Zyklus', cyclesText: 'Im Durchschnitt der letzten drei', chart: 'Fertige und nicht fertige Tage je Zyklus', done: 'Fertig', left: 'Nicht fertig', average: 'Durchschnitt', toCycle: 'Aufgaben ansehen', toCycleLong: 'Aufgaben ansehen, Zyklus {number}',
  },
  timeline: {
    title: 'Zeitplan', phase: 'Phase und ihr letzter Tag', plan: 'Plan der Projekte',
    spare: '{phase} am {day}: {n} Arbeitstage Puffer | {phase} am {day}: {n} Arbeitstag Puffer | {phase} am {day}: {n} Arbeitstage Puffer',
    exact: '{phase} am {day}: kein Puffer', short: '{phase} am {day}: {n} Arbeitstage zu wenig | {phase} am {day}: {n} Arbeitstag zu wenig | {phase} am {day}: {n} Arbeitstage zu wenig',
    alone: '{phase} am {day}', free: 'Nichts ist außer Haus gebucht', empty: 'Noch ist nichts geplant',
    emptyText: 'Hier bekommt jedes Projekt seine Phasen, eine nach der anderen. Was auf eine andere Phase wartet, rückt mit, wenn die sich verschiebt.',
    allLinks: 'Alle Verknüpfungen zeigen', nearLinks: 'Verknüpfungen nur am Zeiger zeigen', opened: 'Was offen ist',
    booked: '{why}.', bookedNext: '{why}. Der nächste freie Termin beginnt am {day}.', late: 'Sollte seit {days} fertig sein', asks: '{name} bittet um {dates}',
    newPhase: 'Neue Phase', left: 'noch {days}', until: 'bis {day}',
  },
  phase: {
    dates: 'Termin', start: 'Erster Tag', end: 'Letzter Tag', weekend: 'Am Wochenende arbeitet niemand.', earlier: 'Eine Woche früher', later: 'Eine Woche später', move: 'Verschieben', back: 'Zurücksetzen',
    begun: 'Sie läuft schon, deshalb lässt sich nur ihr letzter Tag verschieben.', answer: 'Antworten',
    after: 'Beginnt nach', afterNone: 'Nichts. Sie kann jederzeit beginnen.', holds: 'Hält auf', holdsNone: 'Nichts wartet auf sie.', addAfter: 'Phase hinzufügen, nach der sie beginnt', find: 'Phase finden', unlink: 'Beginnt nicht mehr nach {phase}',
    ends: 'endet {day}', next: '{days} später', nextNone: 'am Tag danach', tooEarly: '{days} zu früh', clash: '{phase} endet {days} zu spät dafür.',
    done: 'Als fertig markieren', open: 'Doch nicht fertig', rename: 'Umbenennen', name: 'Name', save: 'Speichern', delete: 'Phase löschen', cancel: 'Abbrechen', actions: 'Mehr zu {phase}',
    rebook: '{phase} auf {day} legen', rebookTitle: '{phase} auf {day} legen?', rebookText: '{why}. Ein anderer Termin kostet {cost}, der nächste freie beginnt am {day}.', keep: '{day} behalten', follows: 'Was daraus folgt', was: 'war {day}',
    newTitle: 'Neue Phase', create: 'Phase anlegen', project: 'Projekt', nothing: 'Nichts', nameMissing: 'Gib ihr einen Namen.', dayMissing: 'Wähle einen Tag.', backwards: 'Der letzte Tag muss nach dem ersten kommen.',
  },
  gate: {
    needs: 'Was zuerst erfüllt sein muss', signers: 'Unterschrieben von', day: 'Tag', notYet: 'noch nicht', sign: '„{gate}“ unterschreiben', open: 'Öffnen',
    waits: 'Unterschrieben wird, sobald {n} weitere Dinge erfüllt sind. | Unterschrieben wird, sobald noch eine Sache erfüllt ist. | Unterschrieben wird, sobald {n} weitere Dinge erfüllt sind.', others: 'Deine Unterschrift ist hier nicht gefragt.', yours: 'Du hast unterschrieben.', signed: 'Alle haben unterschrieben. Der Tag steht.',
    phaseUntil: '{phase}, bis {day}',
  },
  project: {
    lead: 'Leitung', open: 'Noch zu tun', openNone: 'Jede geplante Aufgabe ist erledigt.', days: '{done} von {days} in Aufgaben sind erledigt', noDays: 'Noch sind keine Aufgaben geplant.', noPlan: 'Noch keine Phasen.',
    notes: 'Statusnotizen', notesNone: 'Noch hat niemand eine Notiz geschrieben.', write: 'Notiz schreiben', health: 'Wie es steht', text: 'Was sich geändert hat und was als Nächstes kommt', post: 'Notiz eintragen', cancel: 'Abbrechen',
    offTrack: '{project} als nicht im Plan markieren', shortNote: '{last} endet {days} zu spät für {phase}.',
  },
  workload: {
    title: 'Auslastung', grid: 'Arbeit aller nach Wochen', person: 'Person', unit: 'T', thisWeek: 'Diese Woche', nextWeek: 'Nächste Woche', isAway: 'Abwesend',
    over: '{names} hat {week} mehr, als passt | {names} haben {week} mehr, als passt', many: '{n} Personen haben {week} mehr, als passt',
    away: '{names} ist {week} abwesend und hat {days} geplant | {names} sind {week} abwesend und haben {days} geplant',
    nothing: 'Noch ist nichts geplant', fits: 'Alle schaffen, was geplant ist', fitsNow: 'Diese Woche schaffen alle, was geplant ist.', fitsLater: 'Danach schaffen alle, was geplant ist.', free: 'Frei: {now} diese Woche, {next} nächste Woche.',
    suggest: 'Umverteilung vorschlagen', suggested: 'Vorschlag', give: '{days} von {from} an {to}, {week}', wait: '{days} von {name}, {week} statt {was}',
    rule: 'Niedrigste Priorität zuerst, nichts Begonnenes und nichts, das wartet. Wer im Team Platz hat, übernimmt, sonst wartet es eine Woche.',
    apply: '{n} Aufgaben verschieben | {n} Aufgabe verschieben | {n} Aufgaben verschieben', discard: 'Verwerfen', none: 'Es ist nichts zu verschieben: alle schaffen, was geplant ist.',
  },
}
