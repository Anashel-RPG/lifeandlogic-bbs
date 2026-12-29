// follows: edge
// The board itself. `main.ts` asks for it once the words of the reader's language are here.
import { startComing } from './portal/came';
import { start } from './shell';
import { parts } from './parts';

// The code that comes back from the portal leaves the address before the shell reads it.
startComing();
void start(parts);
