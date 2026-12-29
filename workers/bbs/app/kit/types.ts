// follows: simple
// What a screen, a command and a window are. Every area writes to these shapes, and the shell knows nothing else about them.
import type { Look } from '../../src/shapes/base';

/** What a window is about: `{ id: 'c-7f…' }`, `{ id: 'c-7f…', n: '41' }`. Text only, because it is kept with the layout and opens again after a reload. */
export type Given = Readonly<Record<string, string>>;
/** `[left, top, width, height]`, in the pixels of the model. */
export type Rect = readonly [left: number, top: number, width: number, height: number];

/** One window that is open. The shell makes the frame, the title and the controls. The screen fills `body`. */
export interface Win {
  /** `mail`, `conf-c-7f…`, `read-…`. The node is `section#w-<key>`, with `data-win="<kind>"`. */
  readonly key: string;
  readonly kind: string;
  readonly given: Given;
  readonly frame: HTMLElement;
  readonly body: HTMLElement;
  /** Changes the title, and the unread mark that some titles show. */
  title(text: string): void;
  /** Says in the window what happens or what went wrong. An empty text takes it away. */
  status(text: string): void;
  /** What a phone writes small under the title of its bar, such as « 3 unread ». Said once, even empty, it takes `.summary` and `.bottom` off the phone. Other screens show nothing of it. */
  brief(text: string): void;
  /** Ends when the window closes. Give it to every listener and to every call. */
  readonly signal: AbortSignal;
  front(): void;
  /** The place that this window needs, said while it fills. One that the person placed keeps its own. */
  needs(box: Rect): void;
  /** False when the person chose to stay. */
  close(): Promise<boolean>;
}

/** What became of the last words typed in a window when the session ended: the board has them, nobody has them, or there were none. */
export type Last = 'saved' | 'lost' | '';

/** What a screen gives back once its window is filled. */
export interface Drawn {
  /** The words that make this window ask again: `mail`, `desk`, `board`, `dates`, `conf:<id>`, `room:<id>`, `rights:<id>`, `online`. */
  readonly wants?: readonly string[];
  /** Asks again and draws what changed. The focus, the scroll, the chosen rows and what is typed stay. */
  refresh?(heard: string): void | Promise<void>;
  /** Before it closes. False keeps the window: a draft asks to send, keep or discard. */
  leaving?(): boolean | Promise<boolean>;
  /** The session is over, and the window closes with no question. What became of the last words typed in it. By default, a text that stands in a field is lost. */
  last?(): Last | Promise<Last>;
  /** The `data-item` of the chosen rows, in the order of the screen. */
  chosen?(): readonly string[];
  /** Where the focus goes when the window comes to the front. By default, its first control. */
  focus?(): void;
}

export interface Screen {
  readonly kind: string;
  /** The classes of the model for this window. */
  readonly look?: string;
  /** The first place and size, for each look when they differ. */
  readonly box: Rect | ((look: Look) => Rect);
  /** A window made of icons: its place is remembered, and its size follows what it shows each time that it opens. Null: an ordinary window. */
  readonly snug?: (given: Given) => Rect | null;
  readonly title: string | ((given: Given) => string);
  /** `member` by default. A visitor who opens another one is asked to sign in, then comes back to it. */
  readonly who?: 'anybody' | 'member' | 'staff';
  /** A card or a dialog: no resize, no zoom. */
  readonly fixed?: boolean;
  /** What a window shows as a card for a while, such as a splash: this size, with no resize and no zoom. Null: an ordinary window, at the size that the person gave it. */
  readonly card?: (given: Given) => readonly [width: number, height: number] | null;
  /** Holds the focus until it is answered. */
  readonly modal?: boolean;
  /** Never opened again by a reload, such as a question. */
  readonly passing?: boolean;
  /** The drawings that the shell asks for before the window opens, so that its names come with their pictures. */
  readonly drawings?: readonly string[];
  fill(win: Win): Drawn | void | Promise<Drawn | void>;
}

/** Where the person is when they ask for a command. */
export interface Place {
  readonly win: Win | null;
  readonly kind: string;
  readonly given: Given;
  /** The `data-item` of the rows or icons that are chosen. */
  readonly chosen: readonly string[];
  readonly from: Element | null;
}

/** An act, `data-go="<name>"`. Several areas may give the same name: the first one whose `can` says yes acts. When none does, the menu shows it as unavailable. */
export interface Command {
  readonly name: string;
  can(at: Place): boolean;
  run(at: Place): void | Promise<void>;
}

/** What stands on the background, behind every window. It draws itself again for whoever is here. */
export interface Ground { chosen(): readonly string[]; focus(): void }

/** What each area gives from `app/<area>/index.ts`. One of them fills the background. */
export interface Part { readonly screens: readonly Screen[]; readonly commands: readonly Command[]; readonly ground?: (node: HTMLElement, signal: AbortSignal) => Ground }
