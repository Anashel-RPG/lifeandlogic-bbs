// follows: edge, need
import './looks/index.css';
import { ready } from './tongues';

// The build writes the board beside this file in the page, so both arrive together. Only a French or a Korean page has one more file to read first.
void ready().then(() => import('./board'));
