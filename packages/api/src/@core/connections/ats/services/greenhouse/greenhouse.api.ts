// Greenhouse Harvest API v3 helpers, shared by the Greenhouse connection service
// and the ATS object services (candidate, job, application).
//
// Auth: OAuth2 client credentials (a "Harvest V3 (OAuth)" API credential).
//   POST https://auth.greenhouse.io/token, HTTP Basic client_id:client_secret,
//   form body grant_type=client_credentials[&sub=<greenhouse user id>]
//   -> { access_token, token_type: 'Bearer', expires_in } (about 1 hour).
// The client credentials are stored encrypted (as JSON) in connections.refresh_token,
// the current access token in connections.access_token with expiration_timestamp.
// Pagination: cursor-based; the next page URL is in the Link header (rel="next").
import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { connections as Connection } from '@prisma/client';
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';

export const GREENHOUSE_TOKEN_URL =
  process.env.GREENHOUSE_TOKEN_URL || 'https://auth.greenhouse.io/token';

// Refresh this long before the token actually expires.
const EXPIRY_MARGIN_MS = 2 * 60 * 1000;
const MAX_PAGES = 1000;
const PER_PAGE = 500; // Harvest v3 maximum

export type GreenhouseCredentials = {
  client_id: string;
  client_secret: string;
  // Optional numeric Greenhouse user id to act as (the token's `sub`).
  // Without it, Greenhouse acts as the credential's integration service user.
  user_id?: string;
};

export type GreenhouseToken = {
  access_token: string;
  expires_in: number;
  token_type: string;
};

export async function mintGreenhouseToken(
  creds: GreenhouseCredentials,
): Promise<GreenhouseToken> {
  if (!creds?.client_id || !creds?.client_secret) {
    throw new ReferenceError(
      'Greenhouse needs a Harvest V3 (OAuth) client_id and client_secret',
    );
  }
  const form = new URLSearchParams({ grant_type: 'client_credentials' });
  if (creds.user_id) form.set('sub', String(creds.user_id));
  try {
    const res = await axios.post(GREENHOUSE_TOKEN_URL, form.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      auth: { username: creds.client_id, password: creds.client_secret },
    });
    if (!res.data?.access_token) {
      throw new Error('Greenhouse token response had no access_token');
    }
    return {
      access_token: res.data.access_token,
      expires_in: Number(res.data.expires_in) || 3600,
      token_type: res.data.token_type || 'Bearer',
    };
  } catch (error) {
    const e = error as AxiosError;
    if (e.response) {
      throw new Error(
        `Greenhouse token request failed (${e.response.status}): ${JSON.stringify(
          e.response.data,
        )}`,
      );
    }
    throw error;
  }
}

export function readGreenhouseCredentials(
  connection: Connection,
  crypto: EncryptionService,
): GreenhouseCredentials {
  if (!connection.refresh_token) {
    throw new ReferenceError(
      `Greenhouse connection ${connection.id_connection} has no stored client credentials`,
    );
  }
  return JSON.parse(crypto.decrypt(connection.refresh_token));
}

/** Mint a fresh token for the connection and store it. */
export async function renewGreenhouseToken(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
): Promise<string> {
  const token = await mintGreenhouseToken(
    readGreenhouseCredentials(connection, crypto),
  );
  await prisma.connections.update({
    where: { id_connection: connection.id_connection },
    data: {
      access_token: crypto.encrypt(token.access_token),
      expiration_timestamp: new Date(Date.now() + token.expires_in * 1000),
      status: 'valid',
    },
  });
  return token.access_token;
}

/** A valid access token for the connection, renewed when it is about to expire. */
export async function getGreenhouseAccessToken(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
): Promise<string> {
  const exp = connection.expiration_timestamp
    ? new Date(connection.expiration_timestamp).getTime()
    : 0;
  if (connection.access_token && exp - EXPIRY_MARGIN_MS > Date.now()) {
    return crypto.decrypt(connection.access_token);
  }
  return renewGreenhouseToken(prisma, crypto, connection);
}

export async function getGreenhouseConnection(
  prisma: PrismaService,
  linkedUserId: string,
): Promise<Connection> {
  const connection = await prisma.connections.findFirst({
    where: {
      id_linked_user: linkedUserId,
      provider_slug: 'greenhouse',
      vertical: 'ats',
    },
  });
  if (!connection) {
    throw new ReferenceError(
      `No Greenhouse connection for linked user ${linkedUserId}`,
    );
  }
  return connection;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One Harvest v3 request. `pathOrUrl` is relative to the connection's account_url
 * (https://harvest.greenhouse.io/v3) or an absolute URL (Link header pages).
 * Renews the token once on 401 and waits on 429 (Retry-After).
 */
export async function greenhouseRequest<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  pathOrUrl: string,
  config: AxiosRequestConfig = {},
): Promise<AxiosResponse<T>> {
  const url = /^https?:\/\//.test(pathOrUrl)
    ? pathOrUrl
    : `${connection.account_url.replace(/\/$/, '')}/${pathOrUrl.replace(
        /^\//,
        '',
      )}`;
  let token = await getGreenhouseAccessToken(prisma, crypto, connection);
  let renewed = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      return await axios.request<T>({
        url,
        method: 'GET',
        ...config,
        headers: {
          'Content-Type': 'application/json',
          ...(config.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      const e = error as AxiosError;
      const status = e.response?.status;
      if (status === 401 && !renewed) {
        renewed = true;
        token = await renewGreenhouseToken(prisma, crypto, connection);
        continue;
      }
      if (status === 429) {
        const retryAfter = Number(e.response.headers['retry-after']) || 10;
        await sleep(Math.min(retryAfter, 60) * 1000);
        continue;
      }
      if (e.response) {
        throw new Error(
          `Greenhouse ${config.method || 'GET'} ${url} failed (${status}): ${JSON.stringify(
            e.response.data,
          )}`,
        );
      }
      throw error;
    }
  }
  throw new Error(`Greenhouse ${url}: too many retries`);
}

export function nextPageUrl(linkHeader?: string): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const m = part.match(/<([^>]+)>\s*;\s*rel="?next"?/i);
    if (m) return m[1];
  }
  return null;
}

/** All records of a Harvest v3 list endpoint, following Link rel="next" cursors. */
export async function greenhouseListAll<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  path: string,
  params: Record<string, string | number> = {},
): Promise<T[]> {
  const out: T[] = [];
  // Filters and per_page may only be sent on the first request; later pages
  // use the cursor URL from the Link header as-is.
  const qs = new URLSearchParams({ per_page: String(PER_PAGE) });
  for (const [k, v] of Object.entries(params)) qs.set(k, String(v));
  let next: string | null = `${path}?${qs}`;
  for (let page = 0; next && page < MAX_PAGES; page++) {
    const res = await greenhouseRequest<T[]>(prisma, crypto, connection, next);
    if (!Array.isArray(res.data)) {
      throw new Error(`Greenhouse ${path}: expected a JSON array`);
    }
    out.push(...res.data);
    next = nextPageUrl(res.headers['link'] as string | undefined);
  }
  return out;
}
