// The Fleet: the day, the week and the rules by which the agents run.
export const fleet = {
  en: {
    title: 'Fleet', lanes: 'Runs of all agents', agent: 'Agent',
    view: { label: 'Show', day: 'Day', week: 'Week', rules: 'Rules' },
    today: 'Today', previousDay: 'Day before', nextDay: 'Next day', previousWeek: 'Week before', nextWeek: 'Next week', nothingBefore: 'Single runs are kept from {date} on',
    glance: {
      stuck: 'Stuck', stuckValue: '{agent}, since {time}', stuckMore: '{agent}, since {time}, and {n} more', nobody: 'Nothing', rests: 'Nothing, the fleet is paused', next: 'Next by itself', nextValue: '{time}, {agent}', none: 'Nothing planned',
      tonight: 'Tonight', tonightValue: '{agent}, {from} to {to}', uncovered: 'No night watch', tonightGap: 'Nobody watches from {from} to {to}',
      clash: 'Booking system overlap', clashValue: '{time}, {agent} and {other}', clashMore: '{time}, {agent} and {other}, and {n} more', clear: 'Not in the next 7 days',
    },
    columns: { runs: 'Runs', month: 'Cost in {month}' }, until: 'until {time}',
    pausedBy: 'Paused by {name}, {date}', pausedAll: 'Paused since {time}',
    groups: { yours: 'Your turn', working: 'Working', open: 'Still open', later: 'Planned', earlier: 'Finished', none: 'Nothing ran, and nothing is planned', ranOn: 'Finished on {day}' },
    laneFailed: 'The runs could not be read.',
    pause: 'Pause the fleet', pauseTitle: 'Pause the fleet?', runsStop: '{n} run stops where it is, and goes on from there afterwards. | {n} runs stop where they are, and go on from there afterwards.', noneStops: 'No run is at work.', pauseLasts: 'It lasts until somebody lets the fleet go on.', plannedOut: 'If that is later than the next planned run, it is left out: {agent}, {at}. | If that is later than the next planned run, it is left out: {agent}, {at}. By tomorrow, {time}, that would be {n} runs.', keepsYours: 'What waits for you stays on the Desk, and can be decided.',
    run: { started: 'Started', cost: 'Cost', plan: 'Plan', result: 'Result', last: 'Last steps', before: 'Before that', open: 'Open run', decide: 'Decide now', side: 'Run' },
    planned: {
      side: 'Planned run', when: 'When', takes: 'Takes about', rule: 'Rule', uses: 'Works on', bookings: 'Booking system', now: 'Run now', skip: 'Skip once', unskip: 'Run it after all', skipped: 'Left out by you',
      moved: 'Moved once, from {time}', always: 'From now on {rule}', back: 'Back to {time}', move: 'Move to', date: 'Day', time: 'Time', save: 'Move the run', same: 'It is planned for then already. Choose another time.', chooseTime: 'Choose a day and a time.',
      with: '{other} runs then, too', clash: '{other} runs then, too, until {until}. Both read the booking system, which slows the counter down.', free: 'Move to {time}', other: 'Show {other}', change: 'Change the rule', gone: 'This run is not planned any more', goneText: 'It was moved, has begun, or its rule was changed.',
    },
    rules: {
      more: 'More for {agent}', unread: 'The rules could not be read.', title: 'What runs by itself', caption: 'Rules by which the agents run', task: 'Task', when: 'When', next: 'Next', last: 'Last runs', on: 'On', off: 'Off', paused: 'Agent paused', event: 'When it happens',
      lastLabel: 'Last {n} runs of {agent}', none: 'None this month',
      byItself: 'Runs by itself', switch: '{agent}: {task}, by itself', change: 'Change when it runs', edit: 'When {agent} runs', byEvent: 'This task does not go by the clock. It begins by itself:', save: 'Save the rule', cancel: 'Cancel', effect: 'Dates you moved or left out by hand are planned as the rule says again.',
    },
    empty: { title: 'No agents yet', text: 'Each agent has a line here: what it did today, what it is doing now, and when it runs next by itself.' },
    keys: { previous: 'Day or week before', next: 'Next day or week', today: 'Today', close: 'Close what is open' },
  },
  de: {
    title: 'Einsatzplan', lanes: 'Läufe aller Agenten', agent: 'Agent',
    view: { label: 'Anzeigen', day: 'Tag', week: 'Woche', rules: 'Regeln' },
    today: 'Heute', previousDay: 'Tag davor', nextDay: 'Nächster Tag', previousWeek: 'Woche davor', nextWeek: 'Nächste Woche', nothingBefore: 'Einzelne Läufe gibt es ab {date}',
    glance: {
      stuck: 'Steckt fest', stuckValue: '{agent}, seit {time}', stuckMore: '{agent}, seit {time}, und {n} weitere', nobody: 'Nichts', rests: 'Nichts, alle Agenten pausieren', next: 'Als Nächstes von selbst', nextValue: '{time}, {agent}', none: 'Nichts geplant',
      tonight: 'Heute Nacht', tonightValue: '{agent}, {from} bis {to}', uncovered: 'Keine Nachtwache', tonightGap: 'Von {from} bis {to} wacht niemand',
      clash: 'Zwei im Buchungssystem', clashValue: '{time}, {agent} und {other}', clashMore: '{time}, {agent} und {other}, und {n} weitere', clear: 'Nicht in den nächsten 7 Tagen',
    },
    columns: { runs: 'Läufe', month: 'Kosten im {month}' }, until: 'bis {time}',
    pausedBy: 'Pausiert von {name}, {date}', pausedAll: 'Pausiert seit {time}',
    groups: { yours: 'Du bist dran', working: 'In Arbeit', open: 'Noch offen', later: 'Geplant', earlier: 'Fertig', none: 'Nichts gelaufen, nichts geplant', ranOn: 'Fertig am {day}' },
    laneFailed: 'Die Läufe ließen sich nicht laden.',
    pause: 'Alle Agenten pausieren', pauseTitle: 'Alle Agenten pausieren?', runsStop: '{n} Lauf hält sofort an und macht danach dort weiter. | {n} Läufe halten sofort an und machen danach dort weiter.', noneStops: 'Kein Lauf ist in Arbeit.', pauseLasts: 'Die Pause gilt, bis jemand die Agenten weitermachen lässt.', plannedOut: 'Dauert sie über den nächsten geplanten Lauf hinaus, fällt er aus: {agent}, {at}. | Dauert sie über den nächsten geplanten Lauf hinaus, fällt er aus: {agent}, {at}. Bis morgen, {time}, wären es {n} Läufe.', keepsYours: 'Was auf dich wartet, bleibt im Eingang und lässt sich entscheiden.',
    run: { started: 'Begonnen', cost: 'Kosten', plan: 'Plan', result: 'Ergebnis', last: 'Letzte Schritte', before: 'Davor', open: 'Lauf öffnen', decide: 'Jetzt entscheiden', side: 'Lauf' },
    planned: {
      side: 'Geplanter Lauf', when: 'Wann', takes: 'Dauert etwa', rule: 'Regel', uses: 'Arbeitet mit', bookings: 'Buchungssystem', now: 'Jetzt starten', skip: 'Einmal auslassen', unskip: 'Doch laufen lassen', skipped: 'Von dir ausgelassen',
      moved: 'Einmal verschoben, vorher {time}', always: 'Ab jetzt {rule}', back: 'Zurück auf {time}', move: 'Verschieben auf', date: 'Tag', time: 'Uhrzeit', save: 'Lauf verschieben', same: 'Dafür ist er schon geplant. Wähle eine andere Zeit.', chooseTime: 'Wähle einen Tag und eine Uhrzeit.',
      with: 'Dann läuft auch {other}', clash: 'Bis {until} läuft auch {other}. Beide lesen das Buchungssystem, das bremst die Schalter an den Terminals.', free: 'Auf {time} verschieben', other: '{other} zeigen', change: 'Regel ändern', gone: 'Dieser Lauf ist nicht mehr geplant', goneText: 'Er wurde verschoben, hat begonnen, oder die Regel wurde geändert.',
    },
    rules: {
      more: 'Mehr zu {agent}', unread: 'Die Regeln ließen sich nicht laden.', title: 'Was von selbst läuft', caption: 'Regeln, nach denen die Agenten laufen', task: 'Aufgabe', when: 'Wann', next: 'Nächster', last: 'Letzte Läufe', on: 'An', off: 'Aus', paused: 'Agent pausiert', event: 'Wenn es eintritt',
      lastLabel: 'Letzte {n} Läufe von {agent}', none: 'Keine in diesem Monat',
      byItself: 'Läuft von selbst', switch: '{agent}: {task}, von selbst', change: 'Ändern, wann er läuft', edit: 'Wann {agent} läuft', byEvent: 'Diese Aufgabe geht nicht nach der Uhr. Sie beginnt von selbst:', save: 'Regel speichern', cancel: 'Abbrechen', effect: 'Termine, die du von Hand verschoben oder ausgelassen hast, gelten wieder nach der Regel.',
    },
    empty: { title: 'Noch keine Agenten', text: 'Jeder Agent hat hier eine Zeile: was er heute getan hat, was er gerade tut und wann er das nächste Mal von selbst läuft.' },
    keys: { previous: 'Tag oder Woche davor', next: 'Nächster Tag oder nächste Woche', today: 'Heute', close: 'Schließen, was offen ist' },
  },
}
