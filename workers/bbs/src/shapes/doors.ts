// follows: simple, door
// Every JSON door of the board: what the page sends, what comes back. A handler and a call that disagree do not compile.
// Class and right of each one are in the table of src/index.ts, printed in doors.txt.
import type { AgentBack, AgentView, AskAgent, MarkDone, MarkFile, PortalView } from './agent';
import type { Num, Page, PersonRef, Sorted } from './base';
import type { Invitation, NewRoom, RoomView, Said, Say } from './chat';
import type { Above, Answers, ConferenceChange, ConferenceView, Decide, NewConference, Post, Posts, NewNotice, Notices, Proposals, RightRow, Talks, Tree, RoomRow } from './conf';
import type { Answer, DateRow, NewDate } from './dates';
import type { Blocked, DeskView, IconLayout, Layout, Listed, MarkChange, Profile, ProfileChange, Settings, Shortcut } from './desk';
import type { LibraryRow, Space, StartFile, Upload } from './files';
import type { AskAnswer, AskRow, BoardDress, DressChange, FolderChange, HomeDoor, NewHome } from './home';
import type { Export, Leave, ReceiptView } from './leave';
import type { Audience, Draft, DraftView, Folder, HistoryRow, Letter, LetterRow, Parent, Sent, Suggestion, UnsentRow } from './mail';
import type { BoardSettings, Case, Decision, MemberAct, MemberRow, NewReport, Notice, OpsView, ReportSlip, Telemetry, TelemetryPage, TelemetryRange, TrailRow, Waiting } from './ops';
import type { Ask, Found } from './search';
import type { AskLink, Hello, Join, Joined, LinkSent, SessionStatus, SignedIn, UseLink } from './sign';
import type { Role } from './base';

interface D<In, Out> { readonly in: In; readonly out: Out }
type None = undefined;
interface Ok { readonly ok: true }

export interface Doors {
  // sign: who is there (src/sign)
  'GET /api/hello': D<None, Hello>;
  'POST /sign-in/ask': D<AskLink, LinkSent>;
  'POST /sign-in': D<UseLink, SignedIn>;
  'POST /api/join': D<Join, Joined>;
  'POST /api/sign-out': D<None, Ok>;
  'GET /api/sessions': D<None, SessionStatus>;
  'POST /api/sessions/end': D<{ readonly id: string | 'others' }, SessionStatus>;

  // desk: my Desktop, my settings, what I have read (src/desk)
  'GET /api/desk': D<None, DeskView>;
  'PUT /api/desk/layout': D<{ readonly key: string; readonly layout: Layout }, Ok>;
  'PUT /api/desk/icons': D<IconLayout, Ok>;
  'PUT /api/desk/settings': D<Partial<Settings>, Settings>;
  'POST /api/desk/shortcuts': D<Omit<Shortcut, 'id'>, Shortcut>;
  'DELETE /api/desk/shortcuts/:id': D<None, Ok>;
  'POST /api/desk/marks': D<MarkChange, Ok>;
  'GET /api/desk/board': D<{ readonly v?: number }, Tree>;

  // people: the Directory, profiles, blocks (src/people)
  /** `home`: only those who are in this BBS, for somebody who is in it too. */
  'GET /api/people': D<{ readonly q: string; readonly next?: string; readonly home?: string }, Page<Listed>>;
  'GET /api/people/online': D<{ readonly next?: string }, Page<Listed>>;
  'GET /api/people/:id': D<None, Profile>;
  'PUT /api/people/me': D<ProfileChange, Profile>;
  'GET /api/people/blocked': D<{ readonly next?: string }, Page<Blocked>>;
  'POST /api/people/:id/block': D<None, Ok>;
  'DELETE /api/people/:id/block': D<None, Ok>;

  // mail: letters, drafts, folders (src/mail)
  'GET /api/mail': D<{ readonly folder?: string; readonly next?: string } & Sorted, Page<LetterRow>>;
  'GET /api/mail/:id': D<None, Letter>;
  'POST /api/mail/:id/read': D<{ readonly read: boolean }, Ok>;
  'GET /api/mail/:id/history': D<None, Page<HistoryRow>>;
  'POST /api/mail/:id/unsend': D<None, Page<UnsentRow>>;
  'POST /api/mail/move': D<{ readonly ids: readonly string[]; readonly folder: string }, Ok>;
  'POST /api/mail/delete': D<{ readonly ids: readonly string[] }, Ok>;
  'POST /api/mail/restore': D<{ readonly ids: readonly string[] }, Ok>;
  'GET /api/mail/folders': D<None, Page<Folder>>;
  'POST /api/mail/folders': D<{ readonly name: string; readonly parent: string | null }, Folder>;
  'PUT /api/mail/folders/:id': D<{ readonly name: string }, Folder>;
  /** The first call says how many things are inside, and the second one, with `sure`, puts them in the trash. */
  'DELETE /api/mail/folders/:id': D<{ readonly sure?: boolean }, { readonly inside: number; readonly done: boolean }>;
  'GET /api/drafts': D<None, Page<DraftView>>;
  'GET /api/drafts/:id': D<None, DraftView>;
  'PUT /api/drafts/:id': D<Draft, { readonly rev: number }>;
  'DELETE /api/drafts/:id': D<None, Ok>;
  'POST /api/drafts/:id/send': D<{ readonly rev: number }, Sent>;
  /** A new draft that answers or forwards, with its title, its people and its quote made by the server. */
  'POST /api/drafts/answer': D<{ readonly parent: Parent; readonly to: Audience | 'forward'; readonly quote: boolean }, DraftView>;
  'GET /api/address': D<{ readonly q: string }, Page<Suggestion>>;

  // conf: conferences, posts, rights (src/conf)
  'POST /api/conferences': D<NewConference, ConferenceView>;
  /** `v` is the number that the line gave: an edge copy answers when it is at least that new. */
  'GET /api/conferences/:id': D<{ readonly v?: number }, ConferenceView>;
  'PUT /api/conferences/:id': D<ConferenceChange, ConferenceView>;
  'DELETE /api/conferences/:id': D<{ readonly sure?: boolean }, { readonly inside: number; readonly done: boolean }>;
  'GET /api/conferences/:id/posts': D<{ readonly before?: number; readonly after?: number; readonly thread?: number; readonly next?: string; readonly v?: number;
    readonly folder?: string; readonly who?: Num } & Sorted, Posts>;
  'GET /api/conferences/:id/posts/:n': D<{ readonly v?: number }, Post>;
  /** A message with what it answers, in one answer. It marks nothing as read. */
  'GET /api/conferences/:id/posts/:n/above': D<{ readonly v?: number }, Above>;
  /** Who and which discussions these letters name here, six of each at most. `who` or `thread` then narrows the list to one of them. */
  'GET /api/conferences/:id/find': D<{ readonly q: string; readonly folder?: string; readonly v?: number }, Proposals>;
  /** What the operators announce in this conference. They alone write there. */
  'GET /api/conferences/:id/announcements': D<{ readonly v?: number }, Notices>;
  'POST /api/conferences/:id/announcements': D<NewNotice, Notices>;
  'DELETE /api/conferences/:id/announcements/:n': D<None, Notices>;
  'POST /api/conferences/:id/announcements/read': D<{ readonly n: readonly number[] }, Ok>;
  /** The discussions of a conference, 30 a page. `down`: the one with the newest message first, which is also what is given without it. */
  'GET /api/conferences/:id/talks': D<{ readonly down?: boolean; readonly next?: string; readonly folder?: string; readonly v?: number }, Talks>;
  'GET /api/conferences/:id/talks/:n': D<{ readonly before: number; readonly folder?: string; readonly v?: number }, Answers>;
  'GET /api/conferences/:id/posts/:n/history': D<None, Page<HistoryRow>>;
  'POST /api/conferences/:id/decide': D<Decide, Ok>;
  'POST /api/conferences/:id/remove': D<{ readonly n: number; readonly why?: string }, Ok>;
  'POST /api/conferences/:id/restore': D<{ readonly n: number }, Ok>;
  'GET /api/conferences/:id/rights': D<{ readonly next?: string }, Page<RightRow>>;
  /** `none` is a line that stays: it shuts the door to that person. `away` takes their line off. With one's own number, `none` leaves the conference. */
  'PUT /api/conferences/:id/rights': D<{ readonly person: Num; readonly role: Role | 'away' }, Page<RightRow>>;
  // home: the BBS of a member (src/conf/homes.ts)
  'POST /api/homes': D<NewHome, ConferenceView>;
  'GET /api/homes/:id': D<None, HomeDoor>;
  'POST /api/homes/:id/join': D<None, { readonly state: 'in' | 'asked' }>;
  'DELETE /api/homes/:id/join': D<None, Ok>;
  'GET /api/homes/:id/asks': D<None, Page<AskRow>>;
  'POST /api/homes/:id/asks': D<AskAnswer, Page<AskRow>>;
  'PUT /api/homes/:id/dress': D<DressChange, ConferenceView>;
  'PUT /api/homes/:id/folders': D<FolderChange, ConferenceView>;
  'DELETE /api/homes/:id/folders/:folder': D<None, ConferenceView>;
  // agent: the agent of a member, and the folders that show the portal (src/agent). `to` is the page of the portal where the person says yes.
  'POST /api/agent/connect': D<AskAgent, { readonly to: string }>;
  'POST /api/agent/finish': D<{ readonly code: string }, AgentBack>;
  'POST /api/agent/disconnect': D<None, AgentView>;
  'GET /api/agent': D<None, AgentView>;
  'GET /api/portal/:id/:folder': D<None, PortalView>;
  'POST /api/portal/:id/:folder/mark': D<MarkFile, MarkDone>;
  'GET /api/conferences/:id/library': D<{ readonly next?: string }, Page<LibraryRow>>;

  // chat: rooms, private chats, invitations (src/chat)
  /** The private rooms where I have a place, so that a window I closed can be opened again. */
  'GET /api/rooms': D<None, Page<RoomRow>>;
  'POST /api/rooms': D<NewRoom, RoomView>;
  'GET /api/rooms/:id': D<{ readonly after?: number; readonly before?: number }, RoomView>;
  'POST /api/rooms/:id/lines': D<Say, Said>;
  'POST /api/rooms/:id/invite': D<{ readonly person: Num }, Ok>;
  'POST /api/rooms/:id/leave': D<None, Ok>;
  'DELETE /api/rooms/:id': D<None, Ok>;
  'GET /api/invitations': D<None, Page<Invitation>>;
  'POST /api/invitations/:id': D<{ readonly yes: boolean }, { readonly room: string | null }>;

  // dates: the calendar (src/dates)
  /** Mine, those I said yes to, those of the news and of the conferences where I have a place. With `conference`, the calendar of that one alone. 400 days at most. */
  'GET /api/dates': D<{ readonly from: number; readonly to: number; readonly next?: string; readonly conference?: string }, Page<DateRow>>;
  'GET /api/dates/:id': D<None, DateRow>;
  'PUT /api/dates/:id': D<NewDate, DateRow>;
  'DELETE /api/dates/:id': D<None, Ok>;
  'POST /api/dates/:id/answer': D<{ readonly answer: Answer }, DateRow>;

  // files: uploads (src/files). The downloads are pages of the browser and not JSON:
  //   GET /files/mail/:letter/:file · GET /files/c/:conference/:n/:file · GET /files/people/:id/:file · GET /files/drafts/:draft/:file
  'GET /api/files': D<None, Space>;
  'POST /api/files': D<StartFile, Upload>;
  'GET /api/files/:id': D<None, Upload>;
  'PUT /api/files/:id/parts/:n': D<Blob, Upload>;
  'POST /api/files/:id/finish': D<None, Upload>;
  'DELETE /api/files/:id': D<None, Ok>;

  // search (src/search)
  'GET /api/search': D<Ask, Found>;

  // ops: reports, and the operator's console (src/ops). Every address in /api/ops is for the staff
  'POST /api/reports': D<NewReport, ReportSlip>;
  'GET /api/reports': D<{ readonly next?: string }, Page<ReportSlip>>;
  'GET /api/ops': D<None, OpsView>;
  'GET /api/ops/cases': D<{ readonly state?: 'open' | 'closed'; readonly next?: string }, Page<Case>>;
  /** Opens one case. For a letter, this reading is written in the log. */
  'GET /api/ops/cases/:id': D<None, Case>;
  'POST /api/ops/cases/:id': D<Decision, Case>;
  // The one copy of a sealed case is a file and not JSON: POST /api/ops/cases/:id/copy with { why }. Its files: GET /files/cases/:id/:file
  'GET /api/ops/members': D<{ readonly q?: string; readonly next?: string }, Page<MemberRow>>;
  'POST /api/ops/members/:id': D<MemberAct, MemberRow>;
  /** Lifts the bar of an address whose account may have ended. NOT_FOUND: no address that is barred is this one. */
  'POST /api/ops/barred': D<{ readonly email: string; readonly why: string }, Ok>;
  'POST /api/ops/notices': D<Notice, Ok>;
  'PUT /api/ops/settings': D<BoardSettings & { readonly why: string }, BoardSettings>;
  'PUT /api/ops/dress': D<BoardDress, BoardDress>;
  'GET /api/ops/log': D<{ readonly next?: string }, Page<TrailRow>>;
  'GET /api/ops/pending': D<None, Page<Waiting>>;
  'GET /api/ops/telemetry': D<{ readonly page: TelemetryPage; readonly range?: TelemetryRange }, Telemetry>;

  // leave: the copy of the account, and its end (src/leave)
  'GET /api/export': D<None, Export>;
  'POST /api/export': D<None, Export>;
  'POST /api/leave': D<Leave, { readonly number: string }>;
  'GET /api/receipts/:number': D<None, ReceiptView>;
}
export type DoorName = keyof Doors;
export type In<K extends DoorName> = Doors[K]['in'];
export type Out<K extends DoorName> = Doors[K]['out'];
export type Handled<K extends DoorName> = Promise<Out<K>>;
export type { Ok, PersonRef };
