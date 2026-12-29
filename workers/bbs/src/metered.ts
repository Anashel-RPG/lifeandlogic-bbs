// follows: owner, simple
// The eleven classes of the board as Cloudflare runs them: each one is the class of its area, with the count of the rows that it reads and writes.
import { Tries as TriesOwn } from '#hub-core/door/count';
import { PrintIndex as PrintIndexOwn } from '#hub-core/vault/person';
import { Board as BoardOwn } from './board/board';
import { Room as RoomOwn } from './chat/room';
import { Conference as ConferenceOwn } from './leave/conference';
import { Person as PersonOwn } from './leave/person';
import { Access as AccessOwn } from './ops/access';
import { Desk as DeskOwn } from './ops/desk';
import { Watch as WatchOwn } from './ops/watch';
import { Directory as DirectoryOwn } from './people/directory';
import { Index as IndexOwn } from './search/words';
import { metered } from './meter';

export class Access extends metered(AccessOwn) {}
export class Board extends metered(BoardOwn) {}
export class Conference extends metered(ConferenceOwn) {}
export class Desk extends metered(DeskOwn) {}
export class Directory extends metered(DirectoryOwn) {}
export class Index extends metered(IndexOwn) {}
export class Person extends metered(PersonOwn) {}
export class PrintIndex extends metered(PrintIndexOwn) {}
export class Room extends metered(RoomOwn) {}
export class Tries extends metered(TriesOwn) {}
export class Watch extends metered(WatchOwn) {}
