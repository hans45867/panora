// Bullhorn REST helpers, shared by the Bullhorn connection service and the ATS
// object services (candidate, job, application, offer).
//
// Auth is three steps (https://bullhorn.github.io/Getting-Started-with-REST):
//   1. loginInfo: GET https://rest.bullhornstaffing.com/rest-services/loginInfo?username=...
//      -> { oauthUrl, restUrl } for the customer's data center (swimlane).
//   2. OAuth 2.0 authorization code (browser) / refresh token, on {oauthUrl}/token.
//      Access tokens last 10 minutes; refresh tokens are single-use and rotate.
//   3. REST login: {restUrl}/login?version=*&access_token=...&ttl=...
//      -> { BhRestToken, restUrl } where restUrl is the corporation's base URL
//      (e.g. https://rest91.bullhornstaffing.com/rest-services/abc123/).
// Every API call sends the BhRestToken header. A 401 means the session ended:
// refresh the access token, log in again, retry once.
//
// Stored on the connection row:
//   access_token          BhRestToken (encrypted)
//   account_url           corporation restUrl, without trailing slash
//   expiration_timestamp  when to open a new session
//   refresh_token         encrypted JSON BullhornStoredAuth (below)
import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { connections as Connection } from '@prisma/client';
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';

// Overridable for tests against a mock (also skips the bullhornstaffing.com host check).
const LOGIN_INFO_URL =
  process.env.BULLHORN_LOGIN_INFO_URL ||
  'https://rest.bullhornstaffing.com/rest-services/loginInfo';
const ALLOW_ANY_HOST = Boolean(process.env.BULLHORN_LOGIN_INFO_URL);

// REST session length requested at login, in minutes. Sessions are renewed
// SESSION_MARGIN_MS before this runs out, and on any 401.
const SESSION_TTL_MINUTES = Number(process.env.BULLHORN_SESSION_TTL_MINUTES) || 60;
const SESSION_MARGIN_MS = 2 * 60 * 1000;

const PAGE_SIZE = 500; // Bullhorn /query maximum
const MAX_PAGES = 1000;

export type BullhornStoredAuth = {
  username: string;
  oauth_url: string; // e.g. https://auth-west.bullhornstaffing.com/oauth
  rest_login_url: string; // e.g. https://rest-west.bullhornstaffing.com/rest-services
  client_id: string;
  client_secret: string;
  refresh_token: string;
};

export type BullhornToken = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

export type BullhornSession = {
  BhRestToken: string;
  restUrl: string;
};

const trimSlash = (u: string) => String(u || '').replace(/\/+$/, '');

function assertBullhornUrl(raw: string, what: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Bullhorn returned an invalid ${what}: ${raw}`);
  }
  if (
    !ALLOW_ANY_HOST &&
    (url.protocol !== 'https:' ||
      !(url.hostname === 'bullhornstaffing.com' || url.hostname.endsWith('.bullhornstaffing.com')))
  ) {
    throw new Error(`Bullhorn returned an unexpected ${what} host: ${url.host}`);
  }
  return trimSlash(raw);
}

function describeAxiosError(prefix: string, error: unknown): Error {
  const e = error as AxiosError;
  if (e?.response) {
    return new Error(
      `${prefix} (${e.response.status}): ${JSON.stringify(e.response.data)}`,
    );
  }
  return new Error(`${prefix}: ${(error as Error)?.message ?? error}`);
}

/** Data-center URLs for an API user. */
export async function bullhornLoginInfo(
  username: string,
): Promise<{ oauth_url: string; rest_login_url: string }> {
  if (!username) throw new ReferenceError('Bullhorn needs the API username');
  let data: any;
  try {
    const res = await axios.get(LOGIN_INFO_URL, { params: { username } });
    data = res.data;
  } catch (error) {
    throw describeAxiosError('Bullhorn loginInfo failed', error);
  }
  if (!data?.oauthUrl || !data?.restUrl) {
    throw new Error(
      `Bullhorn loginInfo returned no oauthUrl/restUrl for "${username}"`,
    );
  }
  return {
    oauth_url: assertBullhornUrl(data.oauthUrl, 'oauthUrl'),
    rest_login_url: assertBullhornUrl(data.restUrl, 'restUrl'),
  };
}

async function bullhornTokenRequest(
  oauthUrl: string,
  params: Record<string, string>,
): Promise<BullhornToken> {
  try {
    // Bullhorn documents the token parameters in the query string of a POST.
    const res = await axios.post(`${trimSlash(oauthUrl)}/token`, null, {
      params,
    });
    if (!res.data?.access_token || !res.data?.refresh_token) {
      throw new Error('Bullhorn token response had no access_token/refresh_token');
    }
    return {
      access_token: res.data.access_token,
      refresh_token: res.data.refresh_token,
      expires_in: Number(res.data.expires_in) || 600,
    };
  } catch (error) {
    if ((error as AxiosError)?.response) {
      throw describeAxiosError('Bullhorn token request failed', error);
    }
    throw error;
  }
}

export function exchangeBullhornCode(
  oauthUrl: string,
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string,
): Promise<BullhornToken> {
  return bullhornTokenRequest(oauthUrl, {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
  });
}

export function refreshBullhornToken(
  stored: BullhornStoredAuth,
): Promise<BullhornToken> {
  return bullhornTokenRequest(stored.oauth_url, {
    grant_type: 'refresh_token',
    refresh_token: stored.refresh_token,
    client_id: stored.client_id,
    client_secret: stored.client_secret,
  });
}

/** REST login: swaps an OAuth access token for a BhRestToken session. */
export async function bullhornRestLogin(
  restLoginUrl: string,
  accessToken: string,
): Promise<BullhornSession> {
  let data: any;
  try {
    const res = await axios.post(`${trimSlash(restLoginUrl)}/login`, null, {
      params: {
        version: '*',
        access_token: accessToken,
        ttl: SESSION_TTL_MINUTES,
      },
    });
    data = res.data;
  } catch (error) {
    throw describeAxiosError('Bullhorn REST login failed', error);
  }
  if (!data?.BhRestToken || !data?.restUrl) {
    throw new Error('Bullhorn REST login returned no BhRestToken/restUrl');
  }
  return {
    BhRestToken: data.BhRestToken,
    restUrl: assertBullhornUrl(data.restUrl, 'restUrl'),
  };
}

export function sessionExpiry(): Date {
  return new Date(Date.now() + SESSION_TTL_MINUTES * 60 * 1000 - SESSION_MARGIN_MS);
}

export function readBullhornAuth(
  connection: Connection,
  crypto: EncryptionService,
): BullhornStoredAuth {
  if (!connection.refresh_token) {
    throw new ReferenceError(
      `Bullhorn connection ${connection.id_connection} has no stored credentials`,
    );
  }
  return JSON.parse(crypto.decrypt(connection.refresh_token));
}

// Refresh tokens are single-use: two renewals racing on one connection would
// leave the loser holding a dead token. Serialise renewals per connection.
const renewals = new Map<string, Promise<string>>();

/**
 * Open a new REST session for the connection (refresh token -> access token ->
 * login), store it with the rotated refresh token, and return the BhRestToken.
 */
export function renewBullhornSession(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
): Promise<string> {
  const id = connection.id_connection;
  const running = renewals.get(id);
  if (running) {
    // Joined a renewal started with another copy of the row: sync ours after.
    return running.then(async (token) => {
      const fresh = await prisma.connections.findUnique({
        where: { id_connection: id },
      });
      Object.assign(connection, {
        access_token: fresh.access_token,
        account_url: fresh.account_url,
        expiration_timestamp: fresh.expiration_timestamp,
        refresh_token: fresh.refresh_token,
      });
      return token;
    });
  }
  const job = (async () => {
    // Re-read: another request may have rotated the refresh token already.
    const fresh = await prisma.connections.findUnique({
      where: { id_connection: id },
    });
    const stored = readBullhornAuth(fresh, crypto);
    const token = await refreshBullhornToken(stored);
    // Persist the rotated refresh token before anything else can fail.
    const rotated = crypto.encrypt(
      JSON.stringify({ ...stored, refresh_token: token.refresh_token }),
    );
    await prisma.connections.update({
      where: { id_connection: id },
      data: { refresh_token: rotated },
    });
    const session = await bullhornRestLogin(stored.rest_login_url, token.access_token);
    const data = {
      access_token: crypto.encrypt(session.BhRestToken),
      account_url: session.restUrl,
      expiration_timestamp: sessionExpiry(),
      refresh_token: rotated,
      status: 'valid',
    };
    await prisma.connections.update({ where: { id_connection: id }, data });
    // keep the caller's in-memory row in step for the rest of its request
    Object.assign(connection, data);
    return session.BhRestToken;
  })();
  renewals.set(id, job);
  job.then(
    () => renewals.delete(id),
    () => renewals.delete(id),
  );
  return job;
}

export async function getBullhornSessionToken(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
): Promise<string> {
  const exp = connection.expiration_timestamp
    ? new Date(connection.expiration_timestamp).getTime()
    : 0;
  if (connection.access_token && exp > Date.now()) {
    return crypto.decrypt(connection.access_token);
  }
  return renewBullhornSession(prisma, crypto, connection);
}

export async function getBullhornConnection(
  prisma: PrismaService,
  linkedUserId: string,
): Promise<Connection> {
  const connection = await prisma.connections.findFirst({
    where: {
      id_linked_user: linkedUserId,
      provider_slug: 'bullhorn',
      vertical: 'ats',
    },
  });
  if (!connection) {
    throw new ReferenceError(
      `No Bullhorn connection for linked user ${linkedUserId}`,
    );
  }
  return connection;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One Bullhorn REST request relative to the corporation restUrl. Renews the session once on 401, waits on 429. */
export async function bullhornRequest<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  path: string,
  config: AxiosRequestConfig = {},
): Promise<AxiosResponse<T>> {
  let token = await getBullhornSessionToken(prisma, crypto, connection);
  let renewed = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    // account_url can change on renewal, so build the URL each time.
    const url = `${trimSlash(connection.account_url)}/${path.replace(/^\//, '')}`;
    try {
      return await axios.request<T>({
        url,
        method: 'GET',
        ...config,
        headers: {
          'Content-Type': 'application/json',
          ...(config.headers || {}),
          BhRestToken: token,
        },
      });
    } catch (error) {
      const e = error as AxiosError;
      const status = e.response?.status;
      if (status === 401 && !renewed) {
        renewed = true;
        token = await renewBullhornSession(prisma, crypto, connection);
        continue;
      }
      if (status === 429) {
        const retryAfter = Number(e.response.headers['retry-after']) || 10;
        await sleep(Math.min(retryAfter, 60) * 1000);
        continue;
      }
      if (e.response) {
        throw new Error(
          `Bullhorn ${config.method || 'GET'} ${path} failed (${status}): ${JSON.stringify(
            e.response.data,
          )}`,
        );
      }
      throw error;
    }
  }
  throw new Error(`Bullhorn ${path}: too many retries`);
}

/**
 * All rows of an entity through /query, paging with start/count (max 500) in
 * id order. `where` is a Bullhorn query expression, e.g. "isDeleted=false".
 */
export async function bullhornQueryAll<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  entity: string,
  fields: string,
  where = 'id>0',
): Promise<T[]> {
  const out: T[] = [];
  let start = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const qs = new URLSearchParams({
      where,
      fields,
      orderBy: 'id',
      start: String(start),
      count: String(PAGE_SIZE),
    });
    const res = await bullhornRequest<any>(
      prisma,
      crypto,
      connection,
      `query/${entity}?${qs}`,
    );
    const rows: T[] = res.data?.data ?? [];
    out.push(...rows);
    start += rows.length;
    // /query has no total: a short page is the last one.
    if (rows.length < PAGE_SIZE) break;
  }
  return out;
}

/** Bullhorn timestamps are epoch milliseconds. */
export function bullhornDate(v: any): string | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  const d = Number.isFinite(n) ? new Date(n) : new Date(String(v));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Bullhorn to-one associations come back as { id, ... }. */
export type BullhornRef = { id: number; [key: string]: any } | null;
