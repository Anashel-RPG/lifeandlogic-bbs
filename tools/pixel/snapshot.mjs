// follows: simple, proof
// A scene of the model as plain HTML: its nodes, with the names that our page uses, and none of its own style.
/** Runs in the page of the model. Gives the HTML of the stage as it is now: what a script wrote in a field is written in the node. */
function read({ look }) {
  const stage = document.querySelector('#stage'), copy = stage.cloneNode(true);
  const live = [...stage.querySelectorAll('*')], made = [...copy.querySelectorAll('*')];
  const put = (from, name, to) => { for (const el of copy.querySelectorAll(from)) { if (name === 'class') el.classList.add(to); else el.setAttribute(name, to); } };
  live.forEach((el, i) => {
    const twin = made[i];
    if (el.matches('input')) { if (el.type === 'checkbox') twin.toggleAttribute('checked', el.checked); else twin.setAttribute('value', el.value); }
    if (el.matches('textarea')) twin.textContent = el.value;
    if (el.matches('option')) twin.toggleAttribute('selected', el.selected);
    if (el.matches('.window')) {
      twin.setAttribute('data-box', [el.style.left, el.style.top, el.style.width, el.style.height, el.style.zIndex].map(parseFloat).join(' '));
      twin.setAttribute('data-win', el.id === 'w-harbor' ? 'conf' : el.id.slice(2));
    }
  });
  const flag = getComputedStyle(stage).getPropertyValue('--flag');
  put('#people,#comment', 'class', 'grow');
  put('.form:has(#person),.form:has(#about-me),label:has(#about-me)', 'class', 'tall');
  put('.demo-note', 'class', 'note'); put('#icon-bank', 'class', 'icon-bank');
  for (const el of [copy, ...made]) el.removeAttribute('style');
  copy.className = look; copy.dataset.flag = /url\("?(.*?)"?\)/.exec(flag)?.[1] ?? ''; copy.querySelector('#frame')?.remove();
  return copy.outerHTML;
}
export const snapshot = (page, look) => page.evaluate(read, { look });

/** The page around it: our sheets, and a script that sets the places by the style object, as the real page does under its policy. */
export const dressed = (html) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content"><title>One scene</title>
<link rel="stylesheet" href="/made/app.css">
<script src="/code/tools/pixel/place.js" defer></script></head>
<body>${html.replaceAll('../visuals/', '/model/visuals/').replaceAll('="media/', '="/model/prototype/media/')}</body></html>`;
