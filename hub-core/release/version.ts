// follows: release, quiet, binding

/** The deploy tool fills this binding. `"version_metadata": { "binding": "CF_VERSION_METADATA" }` in the Worker's config. */
export interface Versioned { CF_VERSION_METADATA: WorkerVersionMetadata }

export interface Version { version: string; tag: string }

/** Which code runs here. Both are empty when the config forgot the binding, and an empty version never passes the live check. */
export function version(env: Versioned): Version {
  const v: WorkerVersionMetadata | undefined = env.CF_VERSION_METADATA;
  return { version: v?.id ?? '', tag: v?.tag ?? '' };
}

/** The answer of /health, for anyone: three fields, and nothing about the inside. */
export function health(env: Versioned, name: string): Response {
  return Response.json({ name, ...version(env) }, { headers: { 'cache-control': 'no-store' } });
}

/** Every binding, secret and variable of a Worker, and how to look for it. The compiler refuses a list that forgets one or names a vault entry « bound ». */
export type Needs<E> = { readonly [K in keyof E]-?: NonNullable<E[K]> extends SecretsStoreSecret ? 'vault' : 'bound' };

export interface Running extends Version { missing: string[] }

/**
 * What runs here and what it lacks, by name and never by value. For a private method, reached by a service binding alone.
 * A vault entry is asked for and its value dropped: the binding can exist and give nothing.
 */
export async function running<E extends Versioned>(env: E, needs: Needs<E>): Promise<Running> {
  const lacks = await Promise.all((Object.keys(needs) as (keyof E & string)[]).map(async (name) => {
    const it: unknown = env[name];
    if (it === undefined || it === null || it === '') return name;
    if (needs[name] !== 'vault') return null;
    try { return (await (it as SecretsStoreSecret).get()) ? null : name; } catch { return name; }
  }));
  return { ...version(env), missing: lacks.filter((name) => name !== null) };
}
