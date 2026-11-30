import {timingSafeEqual} from 'node:crypto';

// Provider activation is a server-owner decision. A key alone never opts in.
export const externalAPIsEnabled = () => process.env.PITCHVIVA_ENABLE_EXTERNAL_APIS === '1';
export const validProviderKey = value => typeof value === 'string' && /^[A-Za-z0-9_-]{20,200}$/.test(value);
export const pendingIntegration = {
  status: 'pending',
  available: false,
  error: 'Live integrations are pending. Continue with the local workspace; your content has not been sent to a provider.'
};

// This token belongs to the trusted gateway. It must never be bundled in the site.
export function providerAccess(authorization) {
  const secret = process.env.PITCHVIVA_PROVIDER_TOKEN || '';
  if (secret.length < 32) return 503;
  const expected = Buffer.from('Bearer ' + secret);
  const supplied = Buffer.from(authorization || '');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? 200 : 401;
}

export function requestBudget(limit, windowMs = 60_000) {
  let used = 0, resetAt = 0;
  return (now = Date.now()) => {
    if (now >= resetAt) { used = 0; resetAt = now + windowMs; }
    if (used >= limit) return Math.max(1, Math.ceil((resetAt - now) / 1000));
    used++;
    return 0;
  };
}

const providerBudget = requestBudget(60);
export function checkProvider(authorization) {
  const status = providerAccess(authorization);
  if (status !== 200) return {status, error: 'Live service access requires a configured trusted gateway.'};
  const retry = providerBudget();
  return retry ? {status: 429, retry, error: 'Live service request limit reached.'} : null;
}

export function trustedProvider(handler) {
  return request => {
    if (request.method === 'POST' && externalAPIsEnabled()) {
      const denial = checkProvider(request.headers.get('authorization'));
      if (denial) return Response.json({error: denial.error}, {status: denial.status, headers: {
        'Cache-Control': 'no-store', ...(denial.retry ? {'Retry-After': String(denial.retry)} : {})
      }});
    }
    return handler(request);
  };
}
