// follows: simple
import { PLACE } from './sayings';

/** A phone has one window and no Desktop behind it, so the shortcuts stay on the computers. */
export const onPhone = (): boolean => matchMedia('(max-width:699.98px)').matches;
/** Where a member finds the icon of a BBS that they made or joined. */
export const iconPlace = (): string => (onPhone() ? PLACE.phone : PLACE.desk);
