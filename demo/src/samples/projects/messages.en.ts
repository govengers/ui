// The English of Lathwork, by where it stands. messages.de.ts has the same keys. What issues,
// projects and people are called is data and stays as it is.
export const en = {
  days: '{n} days | {n} day | {n} days',
  issues: '{n} issues | {n} issue | {n} issues',
  cycleNumber: 'cycle {number}',
  noEstimate: 'no estimate',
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
    history: 'History', comment: 'Write a comment', commentSend: 'Send', commentMissing: 'Write something first.', earlier: 'Show {n} earlier entries | Show {n} earlier entry | Show {n} earlier entries',
    waitsFor: 'Waits for', waitsForNone: 'Nothing. It can go on.', holdsUp: 'Holds up', addLink: 'Add an issue it waits for', findIssue: 'Find an issue', removeLink: 'It no longer waits for {id}',
    start: 'Start', review: 'Ask for review', approve: 'Approve', reopen: 'Reopen',
    copyLink: 'Copy link', linkCopied: 'The link to {id} is copied', linkFailed: 'The browser did not let us copy the link', delete: 'Delete issue', deleteAsk: 'Delete {id}?', deleteText: '"{title}" goes with its history. You can take it back right afterwards.',
    age: 'In progress for {days}. 85 of 100 issues are done within {most}.', gone: '{id} does not exist', goneText: 'It may have been deleted, or the link was cut off when it was copied.',
  },
}
