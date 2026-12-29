// follows: simple
const $ = (s) => document.querySelector(s), room = new URLSearchParams(location.search).get('room') ?? 'r-page';
let last = 0;
function open() {
  const ws = new WebSocket(`wss://${location.host}/api/rooms/${room}/line?after=${last}`);
  ws.onopen = () => { $('#state').textContent = 'open'; };
  ws.onclose = () => { $('#state').textContent = navigator.onLine ? 'closed' : 'offline'; setTimeout(open, 300); };
  ws.onmessage = (e) => { for (const l of JSON.parse(e.data).lines ?? []) if (l.n > last) { last = l.n; const li = document.createElement('li'); li.textContent = l.text; $('#lines').append(li); } };
}
open();
$('#say').onsubmit = async (e) => {
  e.preventDefault();
  const input = $('[name=line]');
  const r = await fetch(`/api/rooms/${room}/lines`, { method: 'POST', body: JSON.stringify({ id: crypto.randomUUID(), text: input.value }) }).catch(() => null);
  if (r?.ok) input.value = '';
};
$('[data-go=keep]').onclick = async () => { const [f] = $('[name=file]').files; const r = await fetch(`/files/${f.name}`, { method: 'PUT', body: f }).catch(() => null);
  $('#state').textContent = r?.ok ? 'kept' : 'not kept'; };
$('[data-go=fault]').onclick = () => { const s = document.createElement('style'); s.textContent = 'body{color:red}'; document.head.append(s); };
