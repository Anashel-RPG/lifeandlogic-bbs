// follows: simple
// The sign-in: the first page, the card and its other side, the choice of a name, the page of a suspended person, and Session Status.
import { open } from '../kit/port';
import { hello } from '../kit/store';
import type { Part } from '../kit/types';
import { join } from './join';
import { asGuest, isVisitor, login } from './login';
import { sent } from './sent';
import { endSession, session } from './session';
import { splash } from './splash';
import { signOut } from './stay';
import { suspended } from './suspended';

export const sign: Part = {
  screens: [splash, login, sent, join, session, suspended],
  commands: [{ name: 'guest', can: () => isVisitor(hello.get()), run: () => asGuest(() => open('desktop')) }, signOut, endSession],
};
