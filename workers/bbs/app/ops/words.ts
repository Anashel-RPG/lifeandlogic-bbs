// follows: simple
// Every sentence of the reports and of the operator's windows.
import type { Verdict } from '../../src/shapes/ops';
import { count } from '../kit/words';
import { REASON, REFUSED } from './reasons';
import { speak } from '../tongues/speak';

export { REASON, REFUSED } from './reasons';

/** What was reported, as a title. */
export const THING: Readonly<Record<string, string>> = { post: 'Message', letter: 'Private message', line: 'Line of chat', profile: 'Profile', file: 'File', other: 'Item' };
export const thing = (kind: string | undefined): string => THING[kind ?? ''] ?? THING['other']!;

export const REPORT = {
  title: 'Report', welcome: 'The picture of a welcome', reason: 'Reason', what: 'What happened', cancel: 'Cancel', send: 'Send Report', sending: 'Sending the report…',
  promise: 'The operator of the board reads your report. The person concerned is not told who sent it.',
  child: 'This item closes at once for everybody, and the operator notifies the police. Do not copy it or send it to anybody. '
    + 'Call 911, or the emergency number where you are, if a child is in danger now.',
  sure: 'Report a picture of a child', sureText: 'You are about to report a sexual or violent picture of a child. The item closes at once for everybody, and the operator writes to the police. '
    + 'For anything else, go back and choose another reason.', back: 'Go Back', yes: 'Send This Report',
  choose: 'Choose a reason, then send your report.',
  nothing: 'There is nothing to report here. Open a message, a line, a file or a profile, then choose Report.',
  by: (kind: string, who: string, where = ''): string => `${thing(kind)} by ${who}${where ? ` in ${where}` : ''}`,
  untitled: '(no subject)', received: 'Report Received', number: 'Number', sent: 'Sent', later: 'The operator’s answer arrives in Reports.', all: 'Open Reports', done: 'Done',
  unsent: 'Your report is not sent', unsentText: 'The text you wrote is lost if you close this window.', keep: 'Keep Writing', discard: 'Discard',
} as const;

export const REPORTS = {
  title: 'Reports', label: 'My reports', number: (n: string): string => `Report ${n}`, about: 'Reason', sent: 'Sent', answer: 'Answer',
  waiting: 'waiting for an answer', answered: 'answered', none: 'The operator has closed this report.', older: 'Older Reports',
  order: (n: number, more: boolean): string => `${more ? 'More than ' : ''}${count(n, 'report')}, the newest first`,
} as const;

export const CONSOLE = {
  title: 'Operator’s Console',
  members: (n: number): string => count(n, 'member'),
  online: (n: number): string => `${count(n, 'person', 'people')} online`, letters: (n: string, most: string): string => `${n} of ${most} emails sent today`,
  tabs: 'What waits', open: 'Reports to decide', closed: 'Reports decided', pending: 'Messages to approve',
  sealed: 'Sealed for the police', acts: 'Acts of the operator', order: 'The newest first', most: 'Without a controller first, then the most messages',
  unled: 'no controller', name: 'Nobody runs a board marked “no controller”. Open it and give somebody that role.',
  reason: 'Reason', what: 'Reported', number: 'Number', at: 'Received', conference: 'Board', waits: 'Waiting',
  by: (kind: string, who: string): string => `${thing(kind)} by ${who}`, profile: (who: string): string => `Profile of ${who}`, times: (n: number): string => `${count(n, 'report')}`,
  messages: (n: number): string => count(n, 'message'), older: 'Older Reports', noneDecided: 'No report is decided yet.',
  settings: 'Board settings', signUps: 'New people can join', holdNew: 'The first messages of a new member wait for approval',
  why: 'Reason for the log', save: 'Save the Settings', undo: 'Undo', saving: 'Saving the settings…', saved: 'The settings are saved.', needWhy: 'Write the reason. The log keeps it with your name.',
  shut: 'Visitors will read that sign-ups are closed. Members keep working as before.', opened: 'Anybody aged 16 or more will be able to open an account.',
  held: 'The first messages of each new member will wait for an approver.', free: 'The messages of new members will appear at once.',
} as const;

interface Said { readonly label: string; readonly more: string; readonly act: string; /** Once it is decided. */ readonly done: string }
/** `shows`, `whole` and `line` stand in the place of « Close the report », « Remove the item » and « Fold the item » where these would be false. */
export const VERDICT: Readonly<Record<Verdict | 'shows' | 'whole' | 'line', Said>> = {
  nothing: { label: 'Close the report', more: 'The item stays as it is.', act: 'Close the Report', done: 'Closed with no action' },
  shows: { label: 'Close the report and show the item', more: 'Everybody can see the item again, and its author receives your reason.', act: 'Close and Show the Item', done: 'Item shown again' },
  fold: { label: 'Fold the item', more: 'The other members see one line in its place and cannot open it. Its author receives your reason.', act: 'Fold the Item', done: 'Item folded' },
  line: { label: 'Fold the line', more: 'Nobody can read this line in the room any more. Its author receives your reason.', act: 'Fold the Line', done: 'Line folded' },
  restore: { label: 'Show the item again', more: 'Everybody can see it again, and its author receives your reason.', act: 'Show the Item', done: 'Item shown again' },
  remove: { label: 'Remove the item', more: 'Nobody can read it any more. Its author receives a message with your reason.', act: 'Remove the Item', done: 'Item removed' },
  whole: {
    label: 'Remove the message that holds this file', more: 'Nobody can read it any more, its words and its other files included. Its author receives a message with your reason.',
    act: 'Remove the Message', done: 'Message removed',
  },
  suspend: {
    label: 'Suspend the member', more: 'They are signed out at once on every device and read your reason. Their messages stay.', act: 'Suspend the Member', done: 'Member suspended',
  },
  ban: {
    label: 'Bar the member', more: 'The account closes, and its address can no longer be used to join. Your reason goes by email.', act: 'Bar the Member', done: 'Member barred',
  },
  free: {
    label: 'Give the item back', more: 'The report was a mistake. The item opens again, and the report waits for your decision.', act: 'Give the Item Back', done: 'Item given back',
  },
  seal: {
    label: 'Seal the item for the police', more: 'It closes at once for everybody, you included, and its copy is kept as evidence. You cannot undo this.', act: 'Seal the Item', done: 'Item sealed',
  },
};
/** For a reason of one or two letters, which the board refuses. */
export const SHORT = { words: 'Write the reason in a few words.' } as const;
export const DAYS: readonly (readonly [string, string])[] = [['1', '1 day'], ['3', '3 days'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['none', 'No end date']];

export const CASE = {
  title: 'Case', reported: (n: number): string => count(n, 'report'), head: (n: string): string => `Report ${n}`, about: 'About', at: 'Received', by: 'Reported by', times: 'Reports', note: 'Their words', state: 'State',
  open: 'to decide', closed: 'decided', sealed: 'sealed', folded: 'folded', close: 'Close', again: 'Decide Again',
  within: (what: string, where: string): string => `${what} in ${where}`, item: 'What was reported',
  before: 'Before it', after: 'After it', gone: 'The item no longer exists. The report stays here.',
  untitled: '(no subject)', download: 'Download', downloadIt: (name: string): string => `Download ${name}`,
  decision: 'Decision', days: 'For', why: 'Reason', choose: 'Decide', needChoice: 'Choose a decision first.',
  reads: { both: 'The person who reported and the author both receive this reason.', reporter: 'The person who reported receives this reason.',
    nobody: 'The log keeps this reason. The person who reported reads only that the item is sealed.' },
  needWhy: 'Write the reason.',
  deciding: 'Writing the decision…', decided: 'The decision is made, and the member who reported has the answer.',
  aged: 'The words of this report left the board 180 days after the decision.',
  withheld: 'The item was sealed for the police with another case.', closeIt: 'You can close this report.', meanwhile: 'The item was sealed for the police meanwhile. This is the case as it is now.',
  newer: 'Another report came meanwhile. This is the case as it is now.', over: 'The legal period is over, and the sealed item is destroyed.',
  sealedNow: 'The item is sealed. Follow the steps in this window.', freed: 'The item is open again. Decide on the report now.', written: 'The notice is in the log.',
} as const;

export const SEALED = {
  facts: 'The sealed item', told: 'Police notified', notYet: 'Not yet', ends: 'Kept until', file: (n: number, all: number): string => (all === 1 ? 'File' : `File ${n}`),
  given: 'Copy given', print: (p: string): string => `SHA-256 ${p}`,
  checked: (when: string): string => `These steps were checked against the law on ${when}. They are no legal advice.`, close: 'Close',
  mistake: 'A report sent by mistake', mistakeText: 'The item is closed, and its words are still in their place until you write the notice to the police. When you know that the report was a mistake, '
    + 'give the item back. Ask the member who reported it, and do not ask what the item shows.',
  known: 'How you know it', knownHint: 'The log keeps it with your name.', needKnown: 'Write how you know that the report was a mistake.', free: 'Give the Item Back',
  freeSure: 'Give this item back?', freeText: 'Everybody who could see the item sees it again. When you have a doubt, keep it closed and notify the police.', keep: 'Keep It Closed',
  police: 'Notice to the police', day: 'Day', time: 'Time', words: 'Who you wrote to', wordsHint: 'The police service and the number of their file. The legal period starts from this notice, and the item can no longer be given back.',
  write: 'Write the Notice in the Case', needDay: 'Give the day and the time of the notice. They cannot be later than now.', needWords: 'Write the police service that you notified.',
  copy: 'Copy for the police', once: 'The board gives this copy once, as one file that you never open. Take it when the police officer asks for it, on the device where it will stay.',
  asked: 'Who asked for it', askedHint: 'The log keeps it with your name.', needAsked: 'Write the name of the officer who asked for the copy.',
  take: 'Save the One Copy', retake: 'Save the Same Copy',
  broken: (hour: string): string => `If the download stopped, save the same copy again before ${hour}. Each try is in the log.`, copying: 'Preparing the copy…',
  short: 'Write who it is in a few words.',
  saved: 'The copy is on its way to the downloads of this device. Check that it is there. Its print is in this window.',
  first: 'Write the notice to the police first.', already: 'The copy was already given. Only the operator who took it can save it again, for one hour.',
} as const;

export const MEMBERS = {
  title: 'Members', label: 'Members', order: 'In alphabetical order',
  search: 'Name', name: 'Name', seen: 'Last seen', reports: 'Reports', standing: 'Account', suspend: 'Suspend…', unsuspend: 'End the Suspension or the Bar…',
  ban: 'Bar…', erase: 'Erase Account…', unbar: 'Barred Address…',
  shown: (n: number, more: boolean): string => `${more ? 'The first ' : ''}${count(n, 'member')}`, more: 'More Members',
  standings: { new: 'not joined yet', member: 'member', suspended: 'suspended', leaving: 'leaving', barred: 'barred' } as Readonly<Record<string, string>>,
} as const;

export const ACT = {
  suspend: { title: 'Suspend a Member', act: 'Suspend',
    text: (who: string): string => `${who} is signed out at once on every device and reads your reason. Their messages and files stay, and they can still copy or delete their account.` },
  unsuspend: { title: 'Open an Account Again', act: 'Open the Account', text: (who: string): string => `${who} can sign in again at once and finds the same messages, files and settings.` },
  ban: { title: 'Bar a Member', act: 'Bar', text: (who: string): string => `The account of ${who} closes, and its address can no longer be used to join. Your reason goes by email.` },
  erase: { title: 'Erase an Account', act: 'Erase…',
    text: (who: string): string => `Do this once you have checked the facts, for a person under 16 for example. The account of ${who} ends for good, and one more question comes before it.` },
  sure: { title: 'Erase this account for good?', act: 'Erase for Good', keep: 'Keep the Account',
    text: (who: string, number: string): string => `The profile, the MailBox, the files and the settings of ${who} (${number}) are erased. `
      + 'Messages that others received stay, signed “Former member”. '
      + 'A post that has answers becomes “Message removed by its author”. You cannot undo this.' },
  days: 'For', why: 'Reason', cancel: 'Cancel', needWhy: 'Write the reason. The log keeps it, and the member can read it.', doing: 'One moment…', number: 'Number', close: 'Close',
  nobody: 'The board has no member with this number. Open Members and choose the person there.',
  refused: { barred: REFUSED.barred, kept: REFUSED.kept, self: 'You cannot do this to your own account.', gone: 'This account ended. There is nothing left to change.',
    'suspend-first': 'Suspend the member first. An account is erased only once it is suspended.',
    sealed: 'An item of this member is sealed for the police. The account stays until the legal period ends.' },
  done: { suspend: (who: string): string => `${who} is suspended.`, unsuspend: (who: string): string => `The account of ${who} is open again.`,
    ban: (who: string): string => `${who} is barred.`, erase: (who: string): string => `The account of ${who} is being erased.` },
} as const;

export const UNBAR = {
  title: 'Barred Address', head: 'Barred address',
  text: 'An address stays barred after its account has ended. Type it here to end the bar. The answer is the same when the address was never barred, so check how you wrote it.',
  email: 'Address', act: 'End the Bar', needEmail: 'Write a whole email address.', needWhy: 'Write the reason. The log keeps it with your name, without the address.',
  close: 'Close', done: 'If this address was barred, the bar is over.',
} as const;

export const NOTICE = {
  title: 'Notice to Everyone', text: 'Notice', mail: 'Also put it in every MailBox', send: 'Send to Everyone', cancel: 'Cancel',
  need: 'Write the notice first.', sending: 'Sending the notice…', done: 'The notice is sent.',
  now: 'Everybody sees it at the top of the screen, now or when they come, until they close it. The log keeps it with your name.',
  unsent: { title: 'Leave without sending?', text: 'What you typed in this window is not sent.', leave: 'Do Not Send' },
  up: 'On the screen now', down: 'Take the Notice Down', taking: 'Taking the notice down…', gone: 'The notice is taken down.',
} as const;

export const LOG = { title: 'Log', label: 'Acts of the operators', order: 'The newest first', at: 'When', who: 'Who', what: 'Act and reason', more: 'Older Lines' } as const;
const EACH = { hour: 'minute', day: 'quarter of an hour', days: 'day' } as const;
export const TELEMETRY = {
  title: 'Telemetry', pages: 'Pages of the telemetry', range: 'Range', ranges: { hour: 'Hour', day: 'Day', days: '90 Days' }, refresh: 'Refresh', asking: 'One moment…', fresh: 'The figures are up to date.',
  at: (when: string): string => `At ${when}`, since: (when: string): string => `Counted since ${when}`, busy: 'The busiest first', heaviest: 'The heaviest first',
  nobody: 'No request is counted yet.',
  // The requests
  requests: 'Requests', errors: 'Errors', half: 'Typical time', slow: 'Where the slowest tenth begins', halfShort: 'Typical', slowShort: 'Slowest tenth',
  ways: 'Ways in, the busiest first', way: 'Way in', doors: { page: 'A page of the board', none: 'An address that does not exist', other: 'Not known' } as Readonly<Record<string, string>>,
  openLines: 'The line of an open Desktop counts when it closes.',
  now: 'Now', today: 'Today', uncounted: 'not counted', striped: 'Striped: not counted.', quiet: 'No request.',
  column: (n: number, bad: number): string => `${count(n, 'request')}, ${count(bad, 'error')}`, release: (tags: string): string => `Release ${tags}.`,
  busiest: (range: keyof typeof EACH, when: string, n: number): string => `Busiest ${EACH[range]}: ${when}, ${count(n, 'request')}.`,
  graph: (range: keyof typeof EACH, first: string): string => `Requests and errors for each ${EACH[range]}, from ${first} to now.`, allErrors: (n: number): string => `${count(n, 'error')} in all.`,
  releases: (all: string): string => `Releases: ${all}.`, releaseAt: (tag: string, when: string): string => `${tag} on ${when}`,
  hand: { hour: 'Minute', day: 'Quarter of an hour', days: 'Day' },
  // The objects
  objects: 'Objects', object: 'Class', many: 'How many', held: 'Rows held', calls: 'Calls', read: 'Rows read', wrote: 'Rows written',
  census: 'From the copies of the night. An account that ended can count for up to 17 days.', nextNight: 'How many and rows held: the count comes with the next night.',
  noCopy: (names: readonly string[]): string => `${names.join(' and ')} ${names.length === 1 ? 'has' : 'have'} no copy of the night, so nobody can count them.`,
  night: (day: string): string => `Night of ${day}`, noNight: 'No night is counted yet',
  // The files
  files_: 'Files', files: 'Files of the members', copies: 'Copies of the night', nextFiles: 'The files are counted at night. The count comes with the next night.', inFiles: (n: number): string => count(n, 'file'),
  number: 'Files', weight: 'Weight', purpose: 'Purpose', type: 'Type', copyOf: 'Copies of', nights: 'Night', weights: 'The weight of the files of the members and of the copies, for each of 90 nights.',
  purposes: { posts: 'Posts', letters: 'Letters', loose: 'Not sent, or on a profile', marks: 'Marks', accounts: 'Copies of accounts', receipts: 'Receipts', other: 'Other' } as Readonly<Record<string, string>>,
  types: { png: 'PNG', jpeg: 'JPEG', gif: 'GIF', webp: 'WebP', txt: 'Text', pdf: 'PDF', zip: 'ZIP', mp3: 'MP3', wav: 'WAV', mp4: 'MP4', other: 'Other', unread: 'Could not be read' } as Readonly<Record<string, string>>,
  grew: (day: string, a: string, b: string, c: string, d: string): string => `Since ${day}, the files went from ${a} to ${b}, and the copies from ${c} to ${d}.`,
  nightly: (files: string, n: number, copies: string, m: number): string => `files of the members ${files} in ${count(n, 'file')}, copies ${copies} in ${count(m, 'file')}`,
} as const;
export const VIEW = { busy: 'One moment…', again: 'Try Again' } as const;
speak('ops', { REASON, REFUSED, THING, REPORT, REPORTS, CONSOLE, VERDICT, SHORT, DAYS, CASE, SEALED, MEMBERS, ACT, UNBAR, NOTICE, LOG, TELEMETRY, VIEW });
