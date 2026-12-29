// follows: simple, proof
// For the still pages of tools/pixel only: sets each window at its place by the style object, which the policy of the page allows.
for (const el of document.querySelectorAll('[data-box]')) {
  const [left, top, width, height, z] = el.dataset.box.split(' ').map(Number);
  Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, zIndex: String(z) });
}
const flag = document.querySelector('#stage')?.dataset.flag;
if (flag) document.querySelector('#stage').style.setProperty('--flag', `url("${flag.replace('../visuals/', '/model/visuals/')}")`);
