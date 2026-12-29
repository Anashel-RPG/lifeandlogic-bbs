// The library names this type of Cloudflare's runtime. The page never uses it.
interface Fetcher { fetch(input: Request | string | URL, init?: RequestInit): Promise<Response> }
