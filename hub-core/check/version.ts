// follows: shared, proof, rule
// Which version of the library a project holds, whether its files are as they were given, and what the project lacks.
// It holds text only, and the check reads it.
/// <reference path="../node.d.ts" />
import { createHash } from 'node:crypto';
import type { LibraryCard, Release } from '#hub-core/check/card';
import type { Place, Project, Rule } from '#hub-core/check/rules';

/** hub-core/prints.json: the version, the commit behind its tag, and the print of each file. */
export interface Prints { version: string; commit: string; files: Record<string, string> }

const HOME = 'hub-core/', PRINTS = 'hub-core/prints.json', NAME = '#hub-core/*', PATH = './hub-core/*.ts';

/** The files of hub-core that go into a project. The tool, the template, the library's own tests and the settings of its tools stay. */
export const travels = (path: string): boolean =>
  path === 'pattern.json' || (/\.(ts|js|mjs|css)$/.test(path) && !/^(bin|template|tests?|scripts)\/|(^|\/)\.|\.(test|config)\.\w+$/.test(path));

/** Line ends do not count, so every computer gives the same print. */
export const printOf = (text: string): string => createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');

type Pack = Partial<Record<string, Record<string, string>>>;
function json<T>(text: string): T | null { try { return JSON.parse(text) as T; } catch { return null; } }

export function printsIn(project: Project): Prints | null {
  const p = json<Prints>(project.read(PRINTS));
  return p?.version && p.commit && p.files ? p : null;
}

/** Each file of the project's hub-core/ that is not the one of these prints, in a few words. */
export function differences(files: Record<string, string>, project: Project): { file: string; how: string }[] {
  const here = [...project.paths].filter((p) => p.startsWith(HOME) && p !== PRINTS).map((p) => p.slice(HOME.length));
  return [
    ...here.filter((f) => !Object.hasOwn(files, f)).map((f) => ({ file: HOME + f, how: 'is not a file of this version' })),
    ...Object.keys(files).filter((f) => !here.includes(f)).map((f) => ({ file: HOME + f, how: 'is missing' })),
    ...here.filter((f) => Object.hasOwn(files, f) && files[f] !== printOf(project.read(HOME + f))).map((f) => ({ file: HOME + f, how: 'was edited here' })),
  ].sort((a, b) => a.file.localeCompare(b.file));
}

/** The line of package.json that asks a package tool for the library, and what it asks. */
function asked(project: Project): { by: string; line: number } | null {
  const text = project.read('package.json'), pack = json<Pack>(text) ?? {}, ours = /(^|[/@])hub-core(?![\w-])/;
  for (const kind of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'])
    for (const [name, by] of Object.entries(pack[kind] ?? {}))
      if (ours.test(name) || ours.test(by)) return { by, line: text.slice(0, text.indexOf(`"${name}"`)).split('\n').length };
  return null;
}

/** The rule of the check. A project holds the files of one version, whole, and finds them by one name. */
export const library: Rule = {
  name: 'library', says: 'Put the library back as the last commit has it. This project uses it as it is, so open an issue for a change there (library-version).',
  sample: { 'hub-core/steps.ts': 'export {};\n' },
  find(project): Place[] {
    const out: Place[] = [], prints = printsIn(project), by = asked(project);
    const held = [...project.paths].some((p) => p.startsWith(HOME));
    // A copy from before the prints, vendor/hub-core for example. A neighbour's folder starts with « ../ » and has its own check.
    const copies = [...project.paths].flatMap((p) => /^(?!\.\.\/)(.+\/hub-core)\//.exec(p)?.[1] ?? []).filter((d) => !project.paths.has(`${d}/prints.json`));
    for (const file of new Set(copies)) out.push({ file, line: 1, what: 'is an old copy of the library.' });
    if (by) out.push({ file: 'package.json', line: by.line, what: `« ${by.by} » is a link or an address, and the library is a folder of the project.` });
    if (held && json<Pack>(project.read('package.json'))?.imports?.[NAME] !== PATH) out.push({ file: 'package.json', line: 1, what: `"imports": { "${NAME}": "${PATH}" } is missing.` });
    if (held && !prints) out.push({ file: PRINTS, line: 1, what: 'is missing, so nobody can say which version this is.' });
    if (prints) out.push(...differences(prints.files, project).map(({ file, how }) => ({ file, line: 1, what: `${how}.` })));
    return out;
  },
};

/** What a project uses. `version` is null when nothing says it. `modules` is null when an import could not be followed: every piece then counts as used. */
export interface Use { version: string | null; modules: string[] | null }

/** `reached` holds every file that the project's code imports, the library's own imports included: `follow` of check/rules gives it. */
export function useOf(project: Project, reached: readonly string[]): Use {
  const seen = project.shipped.length > 0 && !project.lost.length;
  return {
    version: printsIn(project)?.version ?? /#v(\d+\.\d+\.\d+)$/.exec(asked(project)?.by ?? '')?.[1] ?? null,
    modules: seen ? [...new Set(reached.filter((f) => f.startsWith(HOME)).map((f) => f.slice(HOME.length).replace(/\.\w+$/, '')))].sort() : null,
  };
}

/**
 * The releases that came after the project's version, by the card of the newest one. `must` holds the security repairs of a piece that the project uses.
 * In doubt a piece counts as used: tools and pages use it, or the card no longer has its name. A version that the card does not know lacks every release.
 */
export function lacks(use: Use, newest: LibraryCard): { after: Release[]; must: Release[] } {
  const at = newest.releases.findIndex((r) => r.version === use.version), after = at < 0 ? newest.releases : newest.releases.slice(0, at);
  const used = (m: string) => !use.modules || use.modules.includes(m) || !newest.modules[m] || newest.modules[m].outside === true;
  return { after, must: after.filter((r) => r.kind === 'security' && r.modules.some(used)) };
}
