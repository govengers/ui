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
  thisWeek: 'this week', nextWeek: 'next week', weekOf: 'in the week of {day}',
  support: 'Support',
  numbers: { 0: 'Nothing', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' },
  teams: { FW: 'Firmware', HW: 'Hardware', APP: 'App' },

  nav: {
    today: 'Today', issues: 'Issues', issue: 'Issue', cycle: 'Cycle', timeline: 'Timeline', workload: 'Workload', flow: 'Flow', projects: 'Projects',
    goTo: 'Go to {area}',
  },
  frame: {
    search: 'Search issues, the plan and people', newIssue: 'New issue', issues: 'Issues', projects: 'Projects', phases: 'Phases', gates: 'Gates', cycles: 'Cycles', people: 'People',
    light: 'Light theme', dark: 'Dark theme', look: 'Look', shortcuts: 'Keyboard shortcuts', company: 'Lindgrat Regeltechnik',
  },

  marks: {
    triage: 'Triage', backlog: 'Backlog', todo: 'To do', doing: 'In progress', review: 'In review', done: 'Done', cancelled: 'Cancelled',
    urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low', none: 'No priority',
    onTrack: 'On track', atRisk: 'At risk', offTrack: 'Off track',
    phaseDone: 'Done', phaseRunning: 'Running', phasePlanned: 'Planned', phaseBooked: 'Booked',
    requestReview: 'Review', requestDates: 'Change of dates', requestReport: 'Report', requestQuestion: 'Question',
    blocked: 'Blocked',
  },

  fields: {
    title: 'Title', team: 'Team', project: 'Project', person: 'Person', days: 'Days', cycle: 'Cycle', priority: 'Priority', status: 'Status', due: 'Due', text: 'Description', reviewer: 'Reviewer',
    noProject: 'No project', nobody: 'Nobody', noCycle: 'Backlog', noDue: 'No due date', noDays: 'No estimate', noLabels: 'No labels', labels: 'Labels', issue: 'Issue', id: 'Number', age: 'Begun', reported: 'Reported',
  },
  // Beside the options where one field of an issue is chosen.
  choose: {
    of: '{field} of {id}', free: '{days} free', full: 'nothing free', over: '{days} too many', away: 'away', onlyTeam: 'Takes only issues of {team}',
    planned: 'Planned in {cycle}', fill: '{days} of {all}', fillWith: '{days} of {all}, {then} with this | {days} of {all}, {then} with this | {days} of {all}, {then} with these', otherDay: 'Another day', daysWrong: 'Half days up to 20, like 1.5.',
    dueOn: 'Due {day}', reviewBy: 'Review by {name}',
  },
  // Where an issue stands, on its card, in its row and on its page.
  standing: {
    waits: 'Waits for {others}', waitsLong: 'In progress for {days}, waits for {others}', holds: '{others} waits for it | {others} waits for it | {others} wait for it',
    holdsShort: '{n} wait for it | {n} waits for it | {n} wait for it',
    holdsLong: 'In progress for {days}, {others} waits for it | In progress for {days}, {others} waits for it | In progress for {days}, {others} wait for it',
    long: 'In progress for {days}', already: '{days} already', yours: 'Waits for your review', reviews: '{name} reviews it', reviewLong: '{review}, begun {days} ago',
    triage: 'Nobody has accepted it yet', backlog: 'In no cycle yet', todo: 'Ready to begin', begunToday: 'Begun today', done: 'Done {day}, after {days}', cancelled: 'Declined',
  },
  // The page of issues, as a board and as a list.
  board: {
    stuck: 'One issue waits for {id} | One issue waits for {id} | {number} issues wait for {id}', clear: 'Nothing is stuck', room: '{days} still fit into cycle {number}', roomOver: 'Cycle {number} has {days} too many', roomNone: 'Cycle {number} is full',
    backlog: '{days} of work are in no cycle', backlogNone: 'All work is in a cycle', reported: '{number} reports wait to be accepted | {number} report waits to be accepted | {number} reports wait to be accepted', reportedNone: 'Every report is answered', open: '{days} of work are open', openNone: 'Nothing is open',
    tabs: 'Which issues', cycle: 'Cycle {number}', thisCycle: 'This cycle', nextCycle: 'Next cycle', backlogTab: 'Backlog', triage: 'Triage', all: 'All open', layout: 'View', board: 'Board', list: 'List', label: 'Issues by status',
    search: 'Search issues', noun: 'issues | issue | issues', attention: 'Stands out', waits: 'Waits for others', holds: 'Others wait for it', long: 'Takes longer than usual', due: 'Due today or before',
    dueFact: 'Due {day}', none: { todo: 'Nothing left to start.', doing: 'Nobody works on anything.', review: 'Nothing in review.', done: 'Nothing is done yet.' },
    empty: { cycle: 'Cycle {number} has no issues yet', backlog: 'The backlog is empty', triage: 'No report waits', open: 'Nothing is open' },
    emptyText: { cycle: 'Move some over from the backlog, or write a new one.', backlog: 'New reports arrive in Triage.', triage: 'What customers report stands here until somebody accepts it.', open: 'Write the first issue to begin.' },
    toBacklog: 'Open the backlog', groupBy: 'Group by', byNone: 'Nothing', by: { status: 'By status', assignee: 'By person', project: 'By project', priority: 'By priority', cycle: 'By cycle', none: 'Not grouped' }, selected: '{words}, {days}', more: 'More actions',
    set: { cycle: 'Move to a cycle', status: 'Status', assignee: 'Person', priority: 'Priority' }, deleteMany: 'Delete {n} issues | Delete {n} issue | Delete {n} issues',
    newIn: 'New issue in {group}', newTitle: 'Title of the new issue', openPage: 'Open the page of the issue', next: 'Next issue', previous: 'Previous issue', toList: 'Show as a list', toBoard: 'Show as a board', tick: 'Tick the issue',
  },
  newIssue: {
    title: 'New issue', create: 'Create issue', another: 'Create another', textHint: 'What is wrong or wanted, and how you know that it is done.', plan: 'Without a cycle it goes to the backlog.',
  },

  // What the toast says after a command.
  did: {
    created: '“{title}” is created', deleted: '{id} is deleted', deletedMany: '{n} issues are deleted | {n} issue is deleted | {n} issues are deleted', changed: '{id} is changed | {id} is changed | {id} are changed', commented: 'Your comment is on {id}',
    status: '{id} is now “{to}” | {id} is now “{to}” | {id} are now “{to}”', inReview: '{id} is in review | {id} is in review | {id} are in review', done: '{id} is done | {id} is done | {id} are done', assigned: '{id} goes to {name} | {id} goes to {name} | {id} go to {name}', unassigned: '{id} has nobody now | {id} has nobody now | {id} have nobody now',
    toCycle: '{id} moved to cycle {number}', toBacklog: '{id} moved to the backlog', estimated: '{id}: {days}', priority: '{id}: priority {to}', due: '{id} is due {day} | {id} is due {day} | {id} are due {day}', noDue: '{id} has no due date now | {id} has no due date now | {id} have no due date now',
    project: '{id} belongs to {name} | {id} belongs to {name} | {id} belong to {name}', noProject: '{id} belongs to no project now | {id} belongs to no project now | {id} belong to no project now', taskDone: 'Ticked: {text}', taskOpen: 'Open again: {text}',
    approved: '{id} is approved', sentBack: '{id} goes back to {name}', accepted: '{id} goes to {name}, cycle {number}', acceptedLater: '{id} goes to {name}, into the backlog', declined: '{id} is declined',
    datesMoved: '{phase} moves to {dates}', datesKept: '{phase} keeps its dates',
    phaseMoved: '{phase} is now {dates}', linked: '{phase} starts after {other}', waits: '{phase} waits for {other} now', unlinked: '{phase} no longer waits for {other}', signed: 'You signed “{gate}”', noted: 'Your note is on {project}',
    phaseCreated: '{phase} is in the plan of {project}', phaseRenamed: 'It is called {phase} now', phaseDone: '{phase} is done', phaseOpen: '{phase} is not done yet', phaseDeleted: '{phase} is out of the plan',
    planned: '{id} goes to {name}', plannedWeek: '{id} is planned {week}', plannedBoth: '{id} goes to {name} {week}', unplanned: '{id} is in the backlog again', balanced: '{n} issues moved | {n} issue moved | {n} issues moved', closed: 'Cycle {number} is closed',
  },
  // Why the server says no (server/refuse.ts).
  refused: {
    waits: '{issue} waits for {others}. Finish that first or remove the link.',
    otherTeam: '{person} is not in the {team} team.',
    circle: '{other} already waits for {issue}.',
    notInReview: '{issue} is not in review any more.',
    notInTriage: '{issue} was accepted already.',
    answered: 'This change of dates was answered already.',
    phaseDone: 'The phase “{phase}” is done and keeps its dates.',
    phaseBooked: 'The phase “{phase}” is booked and does not move along.',
    phaseCircle: 'The phase “{other}” already comes after “{phase}”.',
    gateNotReady: 'Not everything is true yet for “{gate}”.',
    notASigner: 'The gate “{gate}” is signed by others.',
    gateSigned: 'Everybody has signed “{gate}”. Its day stands.',
    afterGate: '“{gate}” is a gate. A phase starts after another phase.',
    cycleClosed: 'Cycle {cycle} is closed.',
  },
  // Behind a name in the history: "Tomasz Wieczorek moved it from To do to In progress".
  change: {
    created: 'created it', accepted: 'accepted it: {name}, {days}, {cycle}',
    status: 'moved it from {from} to {to}', review: 'asked {name} for a review', assignee: 'gave it to {name}', assigneeNone: 'took it from everybody',
    estimate: 'estimated {days}', estimateNone: 'removed the estimate', priority: 'set the priority to {to}',
    cycle: 'moved it from {from} to {to}', cycleInto: 'added it to {to}', noCycle: 'the backlog', week: 'planned it for the week of {day}', weekNone: 'took it out of the week',
    project: 'put it into {name}', projectNone: 'took it out of its project', due: 'set the due date to {day}', dueNone: 'removed the due date',
    title: 'renamed it, it was “{from}”', text: 'changed the description', labels: 'changed the labels', waits: 'marked it as blocked by {issue}', unlinked: 'removed the link to {issue}',
    taskDone: 'ticked “{text}”', taskOpen: 'opened “{text}” again',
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
    acceptIt: 'Accept', decline: 'Decline', declineMissing: 'Say why, support passes it on.', plan: 'Who takes it, and when',
    free: '{name}, {days} free', full: '{name}, nothing free', away: '{name}, away',
    answerSend: 'Send answer', answerMissing: 'Write the answer first.',
    datesTitle: '{phase}: {after} instead of {before}', now: 'Now', asked: 'Asked for',
    slackDays: '{n} working days | {n} working day | {n} working days', slackNone: 'none', slack: 'Room before “{phase}”: {before}, then {after}.',
    conflict: '“{phase}” would begin {days} too early.', moves: '{names} moves along. | {names} moves along. | {names} move along.', otherwise: 'Nothing else moves.',
  },
  issue: {
    open: 'Open full page', done: '{done} of {all} done', rolled: 'moved from cycle {number}', noText: 'No description yet.', write: 'Write one', edit: 'Edit', save: 'Save', cancel: 'Cancel', plan: 'Plan', planOf: 'Plan of {id}',
    history: 'History', comment: 'Write a comment', onlyComment: 'Write a comment instead',
    waitsFor: 'Waits for', waitsForNone: 'Nothing. It can go on.', holdsUp: 'Holds up', addLink: 'Add an issue it waits for', findIssue: 'Find an issue', removeLink: 'It no longer waits for {id}',
    accept: 'Accept', start: 'Start', review: 'Ask for review', approve: 'Approve', reopen: 'Reopen', stillWaits: '{id} waits for {others}.', startAnyway: 'Start anyway',
    copyId: 'Copy the number', copyLink: 'Copy link', linkCopied: 'The link to {id} is copied', linkFailed: 'The browser did not let us copy the link', delete: 'Delete issue',
    age: '85 of 100 issues are done within {most}.', gone: '{id} does not exist', goneText: 'It may have been deleted, or the link was cut off when it was copied.',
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

    chart: 'Days of work in cycle {number}', by: 'Day', when: 'When', done: 'Done', forecast: 'At this pace', planned: 'Planned', then: 'Then', today: 'Today', stayOpen: '{days} left open', movedOnGap: '{days} moved on',
    soFar: '{done} of {scope} done', pace: 'after {gone} of {n} working days, an even pace would have {even}', full: 'in {n} working days',

    more: '{days} more than the {start} at the start', less: '{days} less than the {start} at the start', same: '{days}, as at the start',
    doneOn: 'Done {when}', dueOn: 'Due {when}', nothingDone: 'Nothing was finished.', nothingDue: 'Nothing is due.', back: 'What has changed',

    wait: 'What can wait?', waitText: '{days} must go for the rest to be done {when}. Cycle {number} has room for {room}.', another: 'Another {days}', waitFull: '{days} must go for the rest to be done {when}. Cycle {number} is full already.', waitNone: 'Nothing has to go. Cycle {number} has room for {room}.', waitEarly: 'Cycle {number} has room for {room}.',
    waits: 'waits for {others}', rest: 'Then {days} will be open {when}.', restDone: 'Then the rest is done {when}.', restNone: 'Then nothing is left in this cycle.', move: 'Move to cycle {number}', toBacklogMove: 'Move to the backlog', otherWays: 'Other ways to move them', later: 'Later',
    crowded: '{names} would have {days} of {free} in the week of {week}.', crowdedMore: '{names} would have more than fits in the week of {week}.', nothingOpen: 'Nothing is open any more.',
    plan: 'What is planned', plannedText: 'What does not fit goes back to the backlog.', week: 'Week of {day}', outcome: 'What became of it', moved: 'Moved on', nowIn: 'now in cycle {number}', nowBacklog: 'now in the backlog',
    byTeam: 'By team', openNow: 'Left over', room: 'Who has room', roomText: '{days} are free in this cycle. | {days} is free in this cycle. | {days} are free in this cycle.', roomNone: 'Nothing is free in this cycle.', roomOver: '{days} more than fits.', roomMeter: '{name} in cycle {number}', toWorkload: 'Plan by week',

    closeAsk: 'Close cycle {number} with {issues} open? | Close cycle {number} with {issues} open? | Close cycle {number} with {issues} open?', closeAskDone: 'Close cycle {number}?', closeText: '{done} of {scope} are written down as done. What is ticked goes to cycle {next}, the rest to the backlog.', closeTextDone: 'All {scope} are written down as done, and cycle {next} begins.',
    closeCancel: 'Keep it running', closeTable: 'Open issues of cycle {number}', spare: 'Fits with {days} to spare.', exact: 'Fits exactly.', tooMuch: 'Too much for {names}.', of: '{name} ({days}\u00a0of\u00a0{free})',
  },
  flow: {
    title: 'Half of the issues are done within {half}, 85 of 100 within {most}', few: '{issues} are finished so far', none: 'Nothing is finished yet', noneText: 'After {n} finished issues this page says how long one takes, and which open one takes longer.',
    since: '{issues} finished since {day}', teams: 'Teams', allTeams: 'All teams',
    label: 'Working days until an issue is done', axis: 'Working days', counted: 'Finished', open: 'Open now', half: 'Half within {days}', most: '85 of 100 within {days}', tooFew: 'Too few finished issues for a statement ({n} of {enough}).',
    late: 'Open for more than {days}', lateText: '85 of 100 issues were done by then.', lateNone: 'Nothing takes that long at the moment.', took: 'Issues of {days}', back: 'What takes too long', planned: '{days} planned', doing: 'in progress', review: 'with {name} for review',
    cycles: 'All teams finish {days} a cycle', cyclesText: 'On average of the last three', chart: 'Days done and not done per cycle', done: 'Done', left: 'Not done', average: 'Average', toCycle: 'Show its issues', toCycleLong: 'Show its issues, cycle {number}',
  },
  timeline: {
    title: 'Timeline', phase: 'Phase, and its last day', plan: 'Plan of the projects',
    spare: '{phase} on {day}: {n}\u00a0working days to\u00a0spare | {phase} on {day}: {n}\u00a0working day to\u00a0spare | {phase} on {day}: {n}\u00a0working days to\u00a0spare',
    exact: '{phase} on {day}: no\u00a0day to\u00a0spare', short: '{phase} on {day}: {n}\u00a0working days short | {phase} on {day}: {n}\u00a0working day short | {phase} on {day}: {n}\u00a0working days short',
    alone: '{phase} on {day}', free: 'Nothing is booked outside', empty: 'Nothing is planned yet',
    emptyText: 'Every project gets its phases here, one after the other. What waits for another phase gives way when that one moves.',
    allLinks: 'Show all links', nearLinks: 'Show links at the pointer only', opened: 'What is open',
    booked: '{why}.', bookedNext: '{why}. The next free slot starts on {day}.', late: 'Should have ended {days} ago', asks: '{name} asks for {dates}',
    newPhase: 'New phase', left: '{days} left', until: 'until {day}',
  },
  phase: {
    dates: 'Dates', start: 'First day', end: 'Last day', weekend: 'Nobody works on a weekend.', earlier: 'A week earlier', later: 'A week later', move: 'Move it', back: 'Put it back',
    begun: 'It has begun, so only its last day moves.', answer: 'Answer',
    after: 'Starts after', afterNone: 'Nothing. It can start at any time.', holds: 'Holds up', holdsNone: 'Nothing waits for it.', addAfter: 'Add a phase it starts after', find: 'Find a phase', unlink: 'No longer starts after {phase}',
    ends: 'ends {day}', next: '{days} later', nextNone: 'the day after', tooEarly: '{days} too early', clash: '{phase} ends {days} too late for it.',
    done: 'Mark as done', open: 'Not done yet', rename: 'Rename', name: 'Name', save: 'Save', delete: 'Delete phase', cancel: 'Cancel', actions: 'More for {phase}',
    rebook: 'Move {phase} to {day}', rebookTitle: 'Move {phase} to {day}?', rebookText: '{why}. Another slot costs {cost}, and the next free one starts on {day}.', keep: 'Keep {day}', follows: 'What follows', was: 'was {day}',
    newTitle: 'New phase', create: 'Add phase', project: 'Project', nothing: 'Nothing', nameMissing: 'Give it a name.', dayMissing: 'Choose a day.', backwards: 'The last day has to come after the first one.',
  },
  gate: {
    needs: 'What must be true first', signers: 'Signed by', day: 'Day', notYet: 'not yet', sign: 'Sign “{gate}”', open: 'Open',
    waits: 'It can be signed once {n} more things are true. | It can be signed once one more thing is true. | It can be signed once {n} more things are true.', others: 'Your signature is not asked for here.', yours: 'You have signed it.', signed: 'All have signed it. Its day stands.',
    phaseUntil: '{phase}, until {day}',
  },
  project: {
    lead: 'Lead', open: 'Still to do', openNone: 'Every planned issue is done.', days: '{done} of {days} in issues are done', noDays: 'No issues are planned yet.', noPlan: 'No phases yet.',
    notes: 'Status notes', notesNone: 'Nobody has written a note yet.', write: 'Write a note', health: 'How it stands', text: 'What changed, and what comes next', post: 'Post note', cancel: 'Cancel',
    offTrack: 'Mark {project} as off track', shortNote: '{last} ends {days} too late for {phase}.',
  },
  workload: {
    title: 'Workload', grid: 'Work of everybody by week', person: 'Person', unit: 'd', thisWeek: 'This week', nextWeek: 'Next week', isAway: 'Away',
    over: '{names} has more {week} than fits | {names} have more {week} than fits', many: '{n} people have more {week} than fits',
    away: '{names} is away {week} and has {days} planned | {names} are away {week} and have {days} planned',
    nothing: 'Nothing is planned yet', fits: 'Everybody can do what is planned', fitsNow: 'This week everybody can do what is planned.', fitsLater: 'After that everybody can do what is planned.', free: 'Free: {now} this week, {next} next week.',
    suggest: 'Suggest moves', suggested: 'Suggested moves', give: '{days} from {from} to {to}, {week}', wait: '{days} of {name}, {week} instead of {was}',
    rule: 'Lowest priority first, nothing that has begun or waits. A colleague with room takes it, else it waits a week.',
    apply: 'Apply {n} moves | Apply {n} move | Apply {n} moves', discard: 'Discard', none: 'There is nothing to move: everybody can do what is planned.',
  },
  notice: { done: '{id} {title} is done', planned: '{name} added {id} to cycle {cycle}', noted: '{name} wrote a note on {project}' },
  agent: {
    name: 'Assistant', open: 'Open the assistant', close: 'Close the assistant', hint: 'It reads the issues, the plan and the workload, and asks before it changes anything.',
    ask: { freeze: 'What stands between us and the radio freeze?', move: 'Show me how to move the pre-scan', room: 'Who has room this week?' },
    did: {
      phase: 'Read when {phase} ends', phaseNow: 'Reading when {phase} ends', issues: 'Checked what its issues wait for', issuesNow: 'Checking what its issues wait for', open: '{n} open | {n} open',
      week: 'Added up the week of {name}', weekNow: 'Adding up the week of {name}', of: '{days} of {free}', load: 'Read the workload', loadNow: 'Reading the workload', issue: 'Read {id}', issueNow: 'Reading {id}', plan: 'Looked up the dates', planNow: 'Looking up the dates',
    },
    freeze: '{phase} ends {day}, and {n} issues are still open: | {phase} ends {day}, and {n} issue is still open: | {phase} ends {day}, and {n} issues are still open:', freezeNone: 'Nothing. {phase} ends {day}, and all of its issues are done.',
    doing: 'in progress for {days}', review: 'in review by {name}', todo: 'not begun', waits: 'waits for {other} ({name}, due {day})', waitsPlain: 'waits for {other}',
    work: 'That is {days} of work for {name}, who has {planned} planned this week and time for {free}.', give: '{id} can go to {name}, who has room for it.', fits: 'That fits into the week.',
    assign: 'Assign {id} to {name}', person: 'Person', week: 'Week', days: 'Days', thisWeek: 'This week, {span}', gone: '{id} has been changed since. Ask once more.',
    move: '{phase} is planned for {span}. On the timeline you can pull its bar; in its pane you see what follows before you save. I show you the pane.', moveGoal: 'Move {phase}',
    later: 'This moves it by a week. Nothing is saved yet.', follows: 'Here it says what that does to the lab.', save: 'Move it saves the new dates, Put it back forgets them. Both can be undone.',
    room: 'This week {n} people have room: | This week {n} person has room: | This week {n} people have room:', roomLine: '{name}, {days} of {free} free', roomNone: 'Nobody has room this week.', over: '{names} have more than fits. | {names} has more than fits. | {names} have more than fits.', toLoad: 'Open the workload',
    issue: '{title}. {name}, {days}: {status}.', nobody: 'Nobody', unknown: 'I know no issue {id}.',
    can: 'I can tell you\n\n- what stands in the way of a phase: “{freeze}”\n- who has room or too much: “{room}”\n- where an issue stands: “FW-214”\n\nand show you how a phase is moved.',
  },
  story: {
    goal: 'Carry the radio freeze through a day, and still keep the date of the test lab',
    approve: 'Four things wait for you. Leyla’s change comes first: approve it, and it leaves the list.',
    antenna: 'In review has room again. Matteo is about to finish the antenna, HW-88.',
    review: 'He has, so nothing holds FW-214 up any more. Drag it to In review.', reviewPhone: 'He has, so nothing holds FW-214 up any more. Hold it and carry it to In review.',
    hand: 'Tomasz has two days more than fits, Jonas has two free. Drag FW-219 down to Jonas.', handPhone: 'Tomasz has two days more than fits, Jonas has two free. Hold FW-219 and carry it down to Jonas.',
    tick: 'Not everything will be done by Friday. Tick APP-138: it can wait.', forecast: 'Without it the forecast is 60 of 67 days on Friday. Nothing has moved yet.', move: 'Now move it to the next cycle.',
    slip: 'The test lab is booked for March 8. Pull the end of Radio freeze three weeks to the right, to March 5.', slipPhone: 'The test lab is booked for March 8. What if the radio freeze takes three weeks more? Press “A week later” three times.', slipSave: 'The lab would come five working days too early. Move it anyway.',
    undo: 'Two phases have given way, and the lab comes 5 working days too early. Take it back with {keys}.', undoPhone: 'The lab comes 5 working days too early now. Take it back with Undo.',
    yours: 'This menu has eight looks, and what you have done stays in each of them. It is yours now. A reload starts over.',
  },
}
