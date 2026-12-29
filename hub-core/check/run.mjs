#!/usr/bin/env node
// follows: proof, simple
// The one check of a project. It starts on plain Node, with no package installed.
//   npm run check                       the last commit, whole: rules, card, types, tests, dry build
//   npm run check -- --commit <id>      the same for one commit: the gate names the one it ships
//   npm run check -- --as-is            the files as they are now, by the rules alone. It opens no release
//   npm run check -- --learn            writes known.json: a rule never met takes its figures, the others only go down
//   node hub-core/check/run.mjs --night <folder> ...    the newest check reads the projects and stops nobody
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, delimiter, join, posix } from 'node:path';

const { blind, floorOf, follow, late, learn, readProject, runRules } = await import('./rules.ts').catch((e) => {
  console.error(`The check needs Node 22.18 or later (this one is ${process.version}), and in package.json "imports": { "#hub-core/*": "./hub-core/*.ts" }.\n${e.message}`);
  process.exit(1);
});

const OWN = 'hub-core/check/run.mjs', BIG = 1 << 28, LONGEST = 20 * 60_000; // nobody is there at night to stop a test that hangs
function git(folder, args, input) {
  const r = spawnSync('git', args, { cwd: folder, encoding: 'utf8', maxBuffer: BIG, input });
  if (r.status) throw new Error(`git ${args[0]}: ${(r.stderr || String(r.error)).trim()}`);
  return r.stdout;
}

/** The project as one commit holds it, or as the files are now when there is no commit. */
function read(folder, commit) {
  const prefix = git(folder, ['rev-parse', '--show-prefix']).trim(), top = git(folder, ['rev-parse', '--show-toplevel']).trim();
  const list = commit ? git(folder, ['ls-tree', '-r', '-z', '--name-only', '--full-tree', commit]) : git(top, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  const paths = list.split('\0').filter(Boolean).map((p) => posix.relative(prefix || '.', p)).filter((p) => commit || existsSync(join(folder, p)));
  return { prefix, top, project: readProject(paths, (p) => (commit ? git(folder, ['show', `${commit}:./${p}`]) : readFileSync(join(folder, p), 'utf8'))) };
}

/** Every known.json that this project ever committed, up to `commit`. A commit whose files are exactly those of an earlier one went back to it. */
function past(folder, prefix, commit) {
  if (git(folder, ['rev-parse', '--is-shallow-repository']).trim() === 'true') throw new Error('this copy of the repository has no past, so no figure can be compared. Run: git fetch --unshallow');
  const log = (path) => git(folder, ['log', '--format=%H', '--reverse', commit, '--', path]).split('\n').filter(Boolean);
  const all = log('.'), trees = git(folder, ['cat-file', '--batch-check=%(objectname)'], all.map((c) => `${c}:${prefix}\n`).join('')).split('\n');
  const known = (c) => { try { return JSON.parse(git(folder, ['show', `${c}:./known.json`])); } catch { return null; } };
  const wrote = log('known.json');
  return wrote.map((c) => {
    const i = all.indexOf(c), first = trees.indexOf(trees[i]), then = all.slice(0, first + 1);
    return { known: known(c), back: first < i ? wrote.filter((w) => then.includes(w)).length : undefined };
  });
}

/** Card, types, tests and dry build of the commit, in an empty folder outside the project, from its lockfile. Gives back what failed. */
function build(folder, commit, { prefix, top, project }) {
  const home = mkdtempSync(join(tmpdir(), 'hub-check-')), files = join(home, 'files'), at = join(files, prefix);
  // npm puts the tools of the working folder on the path of the scripts it starts. A tool that the lockfile forgot must be missing here.
  const env = Object.fromEntries(Object.entries(process.env).map(([k, v]) => [k, /^path$/i.test(k) ? v.split(delimiter).filter((p) => !p.includes('node_modules')).join(delimiter) : v]));
  const npm = (name, args) => {
    const r = spawnSync('npm', args, { cwd: at, env, encoding: 'utf8', maxBuffer: BIG, timeout: LONGEST, shell: process.platform === 'win32' });
    return r.status === 0 ? null : `${name} failed\n${`${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}`.trim().split('\n').slice(-40).map((l) => `    ${l}`).join('\n')}`;
  };
  try {
    // A neighbour comes along when the code of the project, its tests included, imports it.
    const near = prefix ? follow([...project.paths].filter((p) => !p.startsWith('../')), project.paths, project.read).files.filter((p) => p.startsWith('../')) : [];
    mkdirSync(files);
    git(top, ['--literal-pathspecs', 'archive', '-o', join(home, 'files.tar'), commit, ...(prefix ? [prefix, ...near.map((p) => posix.join(prefix, p))] : [])]);
    // The tar of Git Bash takes « C: » at the head of a path for the name of a computer.
    const tar = spawnSync('tar', ['-xf', '../files.tar'], { cwd: files, encoding: 'utf8' });
    if (tar.status) return `the copy of the commit failed\n${tar.stderr}`;
    return npm('install', ['ci', '--ignore-scripts', '--prefer-offline', '--no-audit', '--no-fund', '--loglevel=error'])
      ?? npm('card', ['run', 'card']) ?? npm('types', ['run', 'types']) ?? (project.scripts.test ? npm('test', ['test']) : null) ?? npm('build', ['run', 'build']);
  } finally { rmSync(home, { recursive: true, force: true }); }
}

/** One line for each thing to do. The same thing at several lines of a file is said once. */
function say(problems) {
  const said = new Map();
  for (const { file, line, rule, say } of problems) {
    const what = `${rule} · ${say}`, key = `${file}\0${what}`;
    said.set(key, { file, what, lines: [...(said.get(key)?.lines ?? []), line] });
  }
  for (const { file, what, lines } of said.values()) console.log(`${file}:${lines.slice(0, 12).join(',')}${lines.length > 12 ? ` and ${lines.length - 12} more` : ''} · ${what}`);
}

/** A folder that Git does not know, for the night only: its files as they are now. */
function loose(folder) {
  const list = (at) => readdirSync(join(folder, at), { withFileTypes: true }).filter((d) => !d.name.startsWith('.') && !['node_modules', 'dist', 'build'].includes(d.name))
    .flatMap((d) => (d.isDirectory() ? list(posix.join(at, d.name)) : d.isFile() ? [posix.join(at, d.name)] : []));
  return readProject(list(''), (p) => readFileSync(join(folder, p), 'utf8'));
}

function night(folders) {
  for (const folder of folders) {
    console.log(`\n${basename(folder)}`);
    try {
      if (spawnSync('git', ['rev-parse', 'HEAD'], { cwd: folder }).status) {
        console.log('is in no commit, so nobody can go back to its code of yesterday. Its files are read as they are now.');
        say(runRules(loose(folder), {}));
        continue;
      }
      const commit = git(folder, ['rev-parse', 'HEAD']).trim(), { prefix, project } = read(folder, commit);
      const problems = runRules(project, floorOf(past(folder, prefix, commit))), passed = late(project.known, new Date().toISOString().slice(0, 10));
      say(problems);
      for (const l of passed) console.log(l);
      if (!problems.length && !passed.length) console.log('nothing to say');
    } catch (e) { console.log(`could not be read: ${e.message}`); }
  }
  return 0;
}

function main(args) {
  // A check that no longer sees stops everything, whatever was asked.
  const lost = blind();
  if (lost.length) { console.log(`The check is blind, and nothing was read. These rules miss their own sample: ${lost.join(', ')}`); return 1; }
  if (args[0] === '--night') return night(args.slice(1));
  const wrong = args[0] && !['--as-is', '--learn', '--commit'].includes(args[0]);
  if (wrong || (args[0] === '--commit' && !args[1])) { console.log('--commit <id> | --as-is | --learn | --night <folder> ...'); return 2; }

  const folder = process.cwd();
  if (args[0] === '--learn') {
    const { project } = read(folder), known = learn(project);
    if (project.paths.has('known.json') && !project.known?.accepted) { console.log('refused · known.json does not read, and writing it again would lose your reasons. Repair it first.'); return 1; }
    writeFileSync(join(folder, 'known.json'), `${JSON.stringify(known, null, 2)}\n`);
    console.log('known.json is written. Fill « hosts », and « why » and « until » wherever they are empty.');
    return 0;
  }

  const whole = args[0] !== '--as-is', last = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${args[1] ?? 'HEAD'}^{commit}`], { cwd: folder, encoding: 'utf8' }).stdout.trim();
  if (whole && !last) { console.log('refused · there is no such commit. Commit first, or run --as-is while you work.'); return 1; }
  const commit = whole ? last : null;
  const seen = read(folder, commit);
  const problems = runRules(seen.project, floorOf(last ? past(folder, seen.prefix, last) : []));
  if (commit && (!seen.project.paths.has(OWN) || git(folder, ['diff', '--name-only', commit, '--', 'hub-core'])))
    problems.unshift({ file: 'hub-core', line: 1, rule: 'commands', say: 'differs here from the commit, so this check is not the one that the commit holds. Commit it, or put it back.' });
  say(problems);
  const what = commit ? `commit ${commit.slice(0, 12)}` : 'the files as they are now';
  if (problems.length) {
    console.log(`refused · ${what} · ${problems.length} problem${problems.length > 1 ? 's' : ''}${commit ? '. The card, the types, the tests and the build did not run' : ''}`);
    return 1;
  }
  if (!commit) { console.log(`the rules pass · ${what} · the card, the types, the tests and the build did not run, and this opens no release`); return 0; }

  const open = git(folder, ['status', '--porcelain', '--', '.']).split('\n').filter(Boolean).length;
  if (open) console.log(`${open} unfinished file${open > 1 ? 's were' : ' was'} not read: what is checked is the commit`);
  const failed = build(folder, commit, seen);
  if (failed) { console.log(`refused · ${what} · ${failed}`); return 1; }
  const none = seen.project.scripts.test ? '' : ` (no test: ${Object.values(seen.project.known.accepted.tests)[0].why})`;
  console.log(`passed · ${what} · rules, card, types, tests${none}, dry build`);
  return 0;
}

try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.log(`refused · the check could not run: ${e.message}`); process.exitCode = 1; }
