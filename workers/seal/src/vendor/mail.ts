// follows: vault, quiet, binding
// The mail service: Resend. This file alone names its host, its key and its words. Its reference: resend.com/docs/api-reference/errors
import { Refused } from '#hub-core/door/refusal';
import { words } from '#hub-core/log';
import { callVendor, VendorSaid, type Vendor } from '#hub-core/vault/vendor';
import { Closed, sha256 } from '#hub-core/vault/ring';

export interface Mail { /** The line of the vault. */ RESEND_KEY?: SecretsStoreSecret; /** Who the letters come from, a setting. */ MAIL_FROM?: string }
export interface Letter { readonly subject: string; readonly text: string; readonly html: string;
  /** The same key and the same letter leave once in 24 hours, whatever the number of tries. */ readonly key: string }

/** `quota`: whether the answer has the header that only the free plan has. The board's own budget of letters depends on it. */
const { log } = words({ events: ['letter'], fields: ['quota'] });

/** The reasons that the service writes in the body of a failure, and that we repeat. Any other one is told by its status alone. */
const NAMES = ['validation_error', 'missing_required_field', 'invalid_idempotency_key', 'invalid_idempotent_request', 'not_found', 'method_not_allowed',
  'daily_quota_exceeded', 'monthly_quota_exceeded', 'rate_limit_exceeded', 'restricted_api_key', 'missing_api_key', 'suspended_api_key', 'invalid_permission'];
const nameIn = (body: string): string => { try { const { name } = JSON.parse(body) as { name?: unknown }; return NAMES.find((one) => one === name) ?? ''; } catch { return ''; } };

/** `heard` keeps the reason of a failure for the caller of this file. The rest of the body goes no further. */
const service = (env: Mail, heard: { name: string }): Vendor => ({
  name: 'mail', host: 'api.resend.com', key: env.RESEND_KEY, header: (key) => ['authorization', `Bearer ${key}`], seconds: 8,
  meant(status, body) {
    heard.name = nameIn(body);
    // Its usual word for 409 is « later ». A key that was used for another letter will never pass.
    if (status === 409 && heard.name === 'invalid_idempotent_request') return 'REFUSED';
    // It says 400 for a key that is wrong. That is our fault, and no letter is refused for it.
    return status === 400 && /api key is invalid/i.test(body) ? 'KEY' : undefined;
  },
});

/**
 * A successful send returns the service's message ID if it is a string, otherwise null.
 * BAD_REQUEST gives a permanent reason for this letter. WAIT means the service is busy or its daily quota is full. CLOSED with « mail_key » requires attention to the key or domain.
 * TRY_AGAIN leaves delivery uncertain. Retry with the same key to avoid sending the letter twice within 24 hours.
 */
export async function sendMail(env: Mail, to: string, { subject, text, html, key }: Letter): Promise<string | null> {
  if (!env.MAIL_FROM) throw new Closed('the settings do not say who the letters come from');
  const heard = { name: '' }, body = JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text, ...(html ? { html } : {}) });
  // The key at the service holds the address too, so two people never share one.
  const init = { method: 'POST', body, headers: { 'content-type': 'application/json', 'idempotency-key': await sha256(`${to}\n${key}`) } };
  try {
    const { id, quota } = await callVendor(service(env, heard), '/emails', init, async (r) => ({ quota: r.headers.has('x-resend-daily-quota'), id: (await r.json<{ id?: unknown }>()).id }));
    log('letter', { vendor: 'mail', status: 200, quota });
    return typeof id === 'string' ? id : null;
  } catch (e) {
    if (!(e instanceof VendorSaid)) throw e;
    const why = heard.name || `mail_${e.status}`;
    log('letter', { vendor: 'mail', status: e.status, word: e.word, why });
    if (e.word === 'REFUSED') throw new Refused('BAD_REQUEST', why);
    if (e.word === 'BUSY') throw new Refused('WAIT', why);
    if (e.word === 'KEY') throw new Refused('CLOSED', 'mail_key');
    throw new Refused('TRY_AGAIN');
  }
}
