// The English of Lathwork, by where it stands. messages.de.ts has the same keys. What issues,
// projects and people are called is data and stays as it is.
export const en = {
  // A number and its word stay in one line.
  days: '{n}\u00a0days | {n}\u00a0day | {n}\u00a0days',
  // Behind a number that stands for itself: "3 of 6 days".
  daysAfter: 'days | day | days',
  // Behind "of" and "with": "3 of 6 days". Other languages have another case there.
  ofDays: '{n}\u00a0days | {n}\u00a0day | {n}\u00a0days', ofDaysAfter: 'days | day | days',
  issues: '{n} issues | {n} issue | {n} issues',
  cycleNumber: 'cycle {number}',
  noEstimate: 'no estimate',
  on: 'on {day}',
  support: 'Support',
  numbers: { 0: 'Nothing', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' },
  teams: { FW: 'Firmware', HW: 'Hardware', APP: 'App' },

  nav: {
    today: 'Today', issues: 'Issues', issue: 'Issue', cycle: 'Cycle', timeline: 'Timeline', workload: 'Workload', flow: 'Flow', projects: 'Projects',
    goTo: 'Go to {area}',
  },
  frame: {
    search: 'Search issues, projects and people', newIssue: 'New issue', issues: 'Issues', projects: 'Projects', people: 'People',
    light: 'Light theme', dark: 'Dark theme', shortcuts: 'Keyboard shortcuts', company: 'Lindgrat Regeltechnik',
  },

  marks: {
    triage: 'Triage', backlog: 'Backlog', todo: 'To do', doing: 'In progress', review: 'In review', done: 'Done', cancelled: 'Cancelled',
    urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low', none: 'No priority',
    onTrack: 'On track', atRisk: 'At risk', offTrack: 'Off track',
    phaseDone: 'Done', phaseRunning: 'Running', phasePlanned: 'Planned', phaseBooked: 'Booked', phaseConflict: 'Too late',
    requestReview: 'Review', requestDates: 'Change of dates', requestReport: 'Report', requestQuestion: 'Question',
    blocked: 'Blocked',
  },

  fields: {
    title: 'Title', team: 'Team', project: 'Project', person: 'Person', days: 'Days', cycle: 'Cycle', priority: 'Priority', status: 'Status', due: 'Due', text: 'Description', reviewer: 'Reviewer',
    noProject: 'No project', nobody: 'Nobody', noCycle: 'Backlog',
  },
  newIssue: {
    title: 'New issue', create: 'Create issue', another: 'Create another', textHint: 'What is wrong or wanted, and how you know that it is done.', plan: 'Without a cycle it goes to the backlog.',
  },

  // What the toast says after a command.
  did: {
    created: '"{title}" is created', deleted: '{id} is deleted', changed: '{id} is changed', commented: 'Your comment is on {id}',
    status: '{id} is now "{to}"', inReview: '{id} is in review', done: '{id} is done', assigned: '{id} goes to {name}', unassigned: '{id} has nobody now',
    toCycle: '{id} moved to cycle {number}', toBacklog: '{id} moved to the backlog', estimated: '{id}: {days}', priority: '{id}: priority {to}', due: '{id} is due {day}', noDue: '{id} has no due date now',
    project: '{id} belongs to {name}', noProject: '{id} belongs to no project now', taskDone: 'Ticked: {text}', taskOpen: 'Open again: {text}',
    approved: '{id} is approved', sentBack: '{id} goes back to {name}', accepted: '{id} goes to {name}, cycle {number}', declined: '{id} is declined',
    datesMoved: '{phase} moves to {dates}', datesKept: '{phase} keeps its dates',
    phaseMoved: '{phase} is now {dates}', linked: '{phase} starts after {other}', unlinked: '{phase} no longer waits for {other}', signed: 'You signed "{gate}"', noted: 'Your note is on {project}',
    planned: '{id} goes to {name}', unplanned: '{id} is not planned any more', balanced: '{n} issues moved | {n} issue moved | {n} issues moved', closed: 'Cycle {number} is closed',
  },
  // Why the server says no (server/refuse.ts).
  refused: {
    waits: '{issue} waits for {others}. Finish that first or remove the link.',
    otherTeam: '{person} is not in the {team} team.',
    circle: '{other} already waits for {issue}.',
    notInReview: '{issue} is not in review any more.',
    notInTriage: '{issue} was taken in already.',
    answered: 'This change of dates was answered already.',
    phaseDone: 'The phase "{phase}" is done and keeps its dates.',
    phaseBooked: 'The phase "{phase}" is booked and does not move along.',
    phaseCircle: 'The phase "{other}" already comes after "{phase}".',
    gateNotReady: 'Not everything is true yet for "{gate}".',
    notASigner: 'The gate "{gate}" is signed by others.',
    cycleClosed: 'Cycle {cycle} is closed.',
  },
  // Behind a name in the history: "Tomasz Wieczorek moved it from To do to In progress".
  change: {
    created: 'created it', accepted: 'took it in: {name}, {days}, {cycle}',
    status: 'moved it from {from} to {to}', review: 'asked {name} for a review', assignee: 'gave it to {name}', assigneeNone: 'took it from everybody',
    estimate: 'estimated {days}', estimateNone: 'removed the estimate', priority: 'set the priority to {to}',
    cycle: 'moved it from {from} to {to}', cycleInto: 'added it to {to}', noCycle: 'the backlog', week: 'planned it for the week of {day}', weekNone: 'took it out of the week',
    project: 'put it into {name}', projectNone: 'took it out of its project', due: 'set the due date to {day}', dueNone: 'removed the due date',
    title: 'renamed it, it was "{from}"', text: 'changed the description', labels: 'changed the labels', waits: 'marked it as blocked by {issue}', unlinked: 'removed the link to {issue}',
    taskDone: 'ticked "{text}"', taskOpen: 'opened "{text}" again',
  },

  today: {
    waiting: '{number} things wait for you', waitingOne: 'One thing waits for you', waitingNone: 'Nothing waits for you',
    waitingHead: 'Waiting for you', workHead: 'Your work until {day}', blockedHead: 'Blocked in {team}', blockedOwn: 'Blocked',
    review: '{name} asks for your review', dates: '{name} wants to move {phase}', report: '{name} reports a problem', question: '{name} asks a question',
    waitsFor: '{issue} waits for {others}', from: '{issue} from {name}',
    back: 'Back to Today', list: 'What waits for you, and your work', pane: 'The chosen entry', nextKey: 'Next entry', previousKey: 'Previous entry', due: 'due {day}',
    emptyTitle: 'Nothing is planned yet', emptyText: 'Requests of your colleagues and your own issues stand here as soon as there are some.',
  },
  request: {
    word: 'Write a comment', wordTo: 'Write a word to {name}', answer: 'Answer {name}',
    approve: 'Approve', changes: 'Ask for changes', changesMissing: 'Say what is missing, {name} gets it with the issue.',
    accept: 'Accept the dates', keep: 'Keep the old dates', keepMissing: 'Say why the dates stay, {name} plans with your answer.',
    takeIn: 'Take it in', decline: 'Decline', declineMissing: 'Say why, support passes it on.', plan: 'Who takes it, and when',
    free: '{name}, {days} free', full: '{name}, nothing free', away: '{name}, away',
    answerSend: 'Send answer', answerMissing: 'Write the answer first.',
    datesTitle: '{phase}: {after} instead of {before}', now: 'Now', asked: 'Asked for',
    slackDays: '{n} working days | {n} working day | {n} working days', slackNone: 'none', slack: 'Room before "{phase}": {before}, then {after}.',
    conflict: '"{phase}" would begin {days} too early.', moves: '{names} moves along. | {names} moves along. | {names} move along.', otherwise: 'Nothing else moves.',
  },
  issue: {
    open: 'Open full page', done: '{done} of {all} done', noText: 'No description yet.', write: 'Write one', edit: 'Edit', save: 'Save', cancel: 'Cancel', plan: 'Plan',
    textHint: 'Markdown. A line that begins with "- [ ]" becomes a box to tick.',
    history: 'History', comment: 'Write a comment', commentSend: 'Send', commentMissing: 'Write something first.',
    waitsFor: 'Waits for', waitsForNone: 'Nothing. It can go on.', holdsUp: 'Holds up', addLink: 'Add an issue it waits for', findIssue: 'Find an issue', removeLink: 'It no longer waits for {id}',
    start: 'Start', review: 'Ask for review', approve: 'Approve', reopen: 'Reopen',
    copyLink: 'Copy link', linkCopied: 'The link to {id} is copied', linkFailed: 'The browser did not let us copy the link', delete: 'Delete issue', deleteAsk: 'Delete {id}?', deleteText: '"{title}" goes with its history. You can take it back right afterwards.',
    age: 'In progress for {days}. 85 of 100 issues are done within {most}.', gone: '{id} does not exist', goneText: 'It may have been deleted, or the link was cut off when it was copied.',
  },
  cycle: {
    // The first line of the page, by where the cycle stands (rules/cycle.ts).
    title: {
      behind: 'At this pace {done} of {scope} will be done {when}', onPlan: 'At this pace all {scope} will be done {when}', allDone: 'All {scope} are done', starts: '{scope} are planned, the forecast starts tomorrow',
      ahead: '{done} of {capacity} are planned', closed: '{done} of {scope} were done', sums: '{done} of {scope} were done', empty: 'Nothing is planned for cycle {number} yet',
    },
    about: 'Cycle {number}, {dates}', left: '{n}\u00a0working days left | {n}\u00a0working day left | {n}\u00a0working days left', movedOn: '{days} moved on to cycle {number}',
    gone: 'Cycle {number} does not exist', goneText: 'The running one is cycle {current}.', running: 'Open cycle {number}', other: 'Cycle {number}', allTeams: 'All teams', teams: 'Teams', close: 'Close cycle',
    sumsTitle: 'Only the sums of this cycle are known', sumsText: 'Lathwork has the issues from cycle 28 on. Of the cycles before, it was told what was planned and what was done.', toFlow: 'Compare all cycles',
    emptyText: 'Move issues over from the backlog, or write down the first one.',

    chart: 'Days of work in cycle {number}', by: 'Day', when: 'When', done: 'Done', forecast: 'At this pace', planned: 'Planned', then: 'Then', today: 'Today', stayOpen: '{days} stay open', movedOnGap: '{days} moved on',
    soFar: '{done} of {scope} done', pace: 'after {gone} of {n} working days, an even pace would have {even}', full: 'in {n} working days',

    more: '{days} more than at the start', less: '{days} less than at the start', same: 'As much as at the start', began: 'It began with {days}.',
    doneOn: 'Done {when}', dueOn: 'Due {when}', nothingDone: 'Nothing was finished.', nothingDue: 'Nothing is due.', back: 'What has changed',

    wait: 'What can wait?', waitText: '{days} have to go for the rest to be done {when}. Cycle {number} has room for {room}.', waitFull: '{days} have to go for the rest to be done {when}. Cycle {number} is full already.', waitNone: 'Nothing has to go. Cycle {number} has room for {room}.', waitEarly: 'Cycle {number} has room for {room}.',
    waits: 'waits for {others}', rest: 'Then {days} stay open {when}.', restDone: 'Then the rest is done {when}.', restNone: 'Then nothing is left in this cycle.', move: 'Move to cycle {number}', toBacklogMove: 'Move to the backlog', otherWays: 'Other ways to move them',
    crowded: '{names} would have {days} of {free} in the week of {week}.', crowdedMore: '{names} would have more than fits in the week of {week}.', nothingOpen: 'Nothing is open any more.',
    plan: 'What is planned', plannedText: 'What does not fit goes back to the backlog.', week: 'Week of {day}', outcome: 'What became of it', moved: 'Moved on', nowIn: 'now in cycle {number}', nowBacklog: 'now in the backlog',
    byTeam: 'By team', openNow: 'Left over', room: 'Who has room', roomText: '{days} are free in this cycle.', roomNone: 'Nothing is free in this cycle.', roomOver: '{days} more than fits.', roomMeter: '{name} in cycle {number}', toWorkload: 'Plan by week',

    closeAsk: 'Close cycle {number} with {issues} open? | Close cycle {number} with {issues} open? | Close cycle {number} with {issues} open?', closeAskDone: 'Close cycle {number}?', closeText: '{done} of {scope} are written down as done. What is ticked goes to cycle {next}, the rest to the backlog.', closeTextDone: 'All {scope} are written down as done, and cycle {next} begins.',
    closeCancel: 'Keep it running', closeTable: 'Open issues of cycle {number}', spare: 'Fits with {days} to spare.', exact: 'Fits exactly.',
  },
  flow: {
    title: 'Half of the issues are done within {half}, 85 of 100 within {most}', few: '{issues} are finished so far', none: 'Nothing is finished yet', noneText: 'After {n} finished issues this page says how long one takes, and which open one takes longer.',
    since: '{issues} finished since {day}', teams: 'Teams', allTeams: 'All teams',
    label: 'Working days until an issue is done', axis: 'Working days', counted: 'Finished', open: 'Open now', half: 'Half within {days}', most: '85 of 100 within {days}', tooFew: 'Too few finished issues for a statement ({n} of {enough}).',
    late: 'Open for more than {days}', lateText: '85 of 100 issues were done by then.', lateNone: 'Nothing takes that long at the moment.', took: 'Issues of {days}', back: 'What takes too long', planned: '{days} planned', doing: 'in progress', review: 'with {name} for review',
    cycles: 'All teams finish {days} a cycle', cyclesText: 'On average of the last three', chart: 'Days done and not done per cycle', done: 'Done', left: 'Not done', average: 'Average', toCycle: 'Open cycle {number}',
  },
}
