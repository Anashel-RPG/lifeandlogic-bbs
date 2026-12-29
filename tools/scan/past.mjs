// follows: proof, simple
// What Git keeps: the files as they are now, each version of each file under each name it had, and what was written about it.
import { spawnSync } from 'node:child_process';

export function git(root, args, input) {
  const r = spawnSync('git', ['-c', 'core.quotepath=off', '-c', 'core.fsmonitor=false', ...args], { cwd: root, input, maxBuffer: 2 ** 30, windowsHide: true });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${(r.stderr?.toString() || String(r.error)).trim()}`);
  return r.stdout;
}
const pieces = (out, by = '\0') => out.toString('utf8').split(by).filter(Boolean);

/** What a commit made now could hold: the known files, and the new ones that .gitignore does not hide. */
export const present = (root) => [...new Set(pieces(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])))].sort();

/** Each version of each file: Map of the print of the bytes, to the names it had and the first commit where it is. */
export function versions(root) {
  if (git(root, ['rev-parse', '--is-shallow-repository']).toString().trim() === 'true') throw new Error('this copy has no past. Run: git fetch --unshallow');
  const found = new Map(), commits = pieces(git(root, ['rev-list', '--all', '--reverse']), '\n'), links = [];
  const add = (id, path, commit) => { const own = found.get(id) ?? new Map(); if (!own.has(path)) own.set(path, commit); found.set(id, own); };
  // A merge is compared with each of its parents, so that a line written while merging is read too.
  const out = commits.length ? pieces(git(root, ['log', '--all', '--reverse', '--root', '-m', '--raw', '--no-abbrev', '--no-renames', '-z', '--format=%x01%H'])) : [];
    let commit = '';
  for (let i = 0; i < out.length; i++) {
    const row = out[i].replace(/^\n/, '');
    if (row.startsWith('\x01')) { commit = row.slice(1, 41); continue; }
    const m = /^:\d+ (\d+) \w+ (\w+) \w/.exec(row); if (!m) continue;
    const path = out[++i]; if (/^0+$/.test(m[2])) continue;
    if (m[1] === '160000') links.push({ path, commit }); else add(m[2], path, commit);
  }
  return { commits, found, links };
}

/** Git returns up to 100 objects per batch. Use the byte count to find the next header because the file itself can contain line breaks. */
export function* bytesOf(root, ids) {
  for (let i = 0; i < ids.length; i += 100) {
    const out = git(root, ['cat-file', '--batch'], `${ids.slice(i, i + 100).join('\n')}\n`);
    for (let at = 0; at < out.length;) {
      const end = out.indexOf(10, at), [id, kind, size] = out.toString('latin1', at, end).split(' ');
      if (kind !== 'blob') throw new Error(`version ${id} cannot be read`);
      yield { id, bytes: out.subarray(end + 1, end + 1 + Number(size)) }; at = end + 2 + Number(size);
    }
  }
}

/** Who made each commit and what they wrote, the words of the tags, and the names of the branches and tags. */
export function told(root) {
  const commits = pieces(git(root, ['log', '--all', '--format=%x01%H%n%an <%ae>%n%cn <%ce>%n%B']), '\x01').map((t) => ({ where: `commit ${t.slice(0,
    12)}`, text: t.slice(t.indexOf('\n') + 1) }));
  const names = pieces(git(root, ['for-each-ref', '--format=%(refname:short)%0a%(if:equals=tag)%(objecttype)%(then)%(taggername) %(taggeremail) %(contents)%(end)%01']),
    '\x01').filter((t) => t.trim());
  return [...commits, ...names.map((t) => ({ where: `the branch or tag ${t.trim().split('\n')[0]}`, text: t }))];
}
