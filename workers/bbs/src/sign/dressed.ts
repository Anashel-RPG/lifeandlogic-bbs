// follows: quiet
// The sign-in letter in the clothes of the board. Tables and inline styles alone, because a mail program reads nothing else. It reads and works with its picture blocked.
import { inHtml } from '#hub-core/door/input';
import type { Lang } from '../shapes/base';
import type { ReadBlock } from '../words/say';

/** `picture` is one address for everybody. No number of a person or of a letter is in it, so it tells nobody who opened what. */
export interface Dressing { readonly board: string; readonly picture: string }
const FONT = 'Geneva,Verdana,Arial,sans-serif', BAR = '#1f4e79', BACK = '#6f8ba6', NIGHT = '#07101f', TABLE = 'role="presentation" cellpadding="0" cellspacing="0"';

const paragraph = (inside: string, size: number): string => `<p style="margin:0 0 12px;font:${size}px/1.5 ${FONT};color:#111111">${inside}</p>`;
const press = (say: string, to: string): string => `<table ${TABLE} style="margin:18px auto 14px"><tr><td bgcolor="${BAR}" style="border:2px solid #000000">`
  + `<a href="${inHtml(to)}" style="display:block;padding:14px 26px;font:bold 18px/1.2 ${FONT};color:#ffffff;text-decoration:none">${inHtml(say)}</a></td></tr></table>`;
/** One link is the button. The others, such as the one to write to us, are words of the text. */
function drawn(block: ReadBlock, size: number, button: boolean): string {
  if (block.kind === 'text') return paragraph(inHtml(block.says.join(' ')), size);
  if (block.kind === 'list') return block.items.map((one) => paragraph(inHtml(one), size)).join('');
  return button ? press(block.say, block.to) : paragraph(`<a href="${inHtml(block.to)}" style="color:${BAR}">${inHtml(block.say)}</a>`, size);
}

/** What comes before the button and the button itself stand on white. The rest stands on grey under them, in the order of the text. */
export function dressed(blocks: readonly ReadBlock[], lang: Lang, { board, picture }: Dressing): string {
  const at = blocks.findIndex((block) => block.kind === 'link') + 1, name = inHtml(board);
  const row = (style: string, colour: string, inside: string): string => `<tr><td bgcolor="${colour}" style="${style}">${inside}</td></tr>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only">`
    + `<title>${name}</title></head><body style="margin:0;padding:0;background:${BACK}"><table ${TABLE} width="100%" bgcolor="${BACK}"><tr><td align="center" style="padding:28px 12px">`
    + `<table ${TABLE} width="560" bgcolor="#d4d4d4" style="width:100%;max-width:560px;border:1px solid #000000">`
    + row(`padding:7px 12px;font:bold 14px/1.3 ${FONT};color:#ffffff;text-align:center;border-bottom:1px solid #000000`, BAR, name)
    + row(`font:bold 22px/1.3 ${FONT};color:#ffffff;text-align:center`, NIGHT, `<img src="${inHtml(picture)}" width="560" alt="${name}" style="display:block;width:100%;height:auto;border:0">`)
    + row('padding:26px 28px 14px;border-top:1px solid #000000;text-align:center', '#ffffff', blocks.slice(0, at).map((block) => drawn(block, 17, true)).join(''))
    + row('padding:16px 28px 6px;border-top:1px solid #999999', '#ececec', blocks.slice(at).map((block) => drawn(block, 14, false)).join(''))
    + '</table></td></tr></table></body></html>';
}
