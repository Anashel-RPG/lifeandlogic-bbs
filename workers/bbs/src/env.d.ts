// The settings of wrangler.jsonc, as the code sees them. A secret can always be missing: without one of the two that wrangler.jsonc asks for, every door is closed.
declare namespace Cloudflare {
  interface GlobalProps { mainModule: typeof import('./index') }
  interface Env {
    PEOPLE: DurableObjectNamespace<import('./index').Person>;
    CONFERENCES: DurableObjectNamespace<import('./index').Conference>;
    ROOMS: DurableObjectNamespace<import('./index').Room>;
    BOARDS: DurableObjectNamespace<import('./index').Board>;
    DIRECTORIES: DurableObjectNamespace<import('./index').Directory>;
    INDEXES: DurableObjectNamespace<import('./index').Index>;
    DESKS: DurableObjectNamespace<import('./index').Desk>;
    ACCESSES: DurableObjectNamespace<import('./index').Access>;
    WATCHES: DurableObjectNamespace<import('./index').Watch>;
    PRINTS: DurableObjectNamespace<import('./index').PrintIndex>;
    TRIES: DurableObjectNamespace<import('./index').Tries>;
    /** Every file of every member. Private: only our code gives one, after the right is checked. */
    FILES: R2Bucket;
    /** One copy of each object for each night, 30 days. */
    COPIES: R2Bucket;
    ASSETS: Fetcher;
    SEAL: Service<import('../../seal/src/index').Seal>;
    /** The listener that keeps the counts of the board. Without it, its window and its door are closed, and nothing is counted. */
    TELEMETRY?: Service<import('../../telemetry/src/index').Desk>;
    /** The portal of an agent: `portal` in the file of the place. Without it, its folders and its votes are closed. */
    PORTAL?: import('./agent/portal').Portal;
    /** Its page where somebody says yes to this board. */
    PORTAL_PAGE: string;
    /** What people call it, and its page where an agent accepts new terms. */
    PORTAL_NAME: string;
    PORTAL_HOME: string;
    CF_VERSION_METADATA: WorkerVersionMetadata;
    /** Our addresses, with commas. */
    HOSTS: string;
    /** The page of the link in a letter, such as https://bbs.example.com/sign-in */
    PAGE: string;
    /** The board's name, who runs it, and the page where anybody may write to them. */
    BOARD: string;
    RUN_BY: string;
    CONTACT: string;
    /** The member who greets the new ones: their number and their name. Empty: the board greets them itself. */
    GREETER: string;
    GREETER_NAME: string;
    /** The invitation to the Discord server of whoever runs the board, with https. Empty: no icon stands on the Desktop. */
    DISCORD: string;
    /** The limits of use, by the name of what is counted. */
    LIMITS: import('./limits').Limits;
    CEILINGS: import('#hub-core/object/ceiling').Ceilings;
    /** `closed`: only the addresses of `INVITED` may join. `open`: everybody. */
    OPENING: 'closed' | 'open';
    /** How many lobbies share the lines of the Desktops. */
    LOBBIES: number;
    /** Every wait for an answer of an object is multiplied by this: 1 on Cloudflare, more on a slow computer that runs the tests. */
    PATIENCE: number;
    SESSION_SECRET_1?: string;
    /** The addresses of the operators, with commas. */
    OPERATORS?: string;
    /** The addresses that may join while the board is closed, with commas. */
    INVITED?: string;
  }
}
declare module '*?raw' { const text: string; export default text; }
