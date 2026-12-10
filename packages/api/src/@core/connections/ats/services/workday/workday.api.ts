// Workday REST helpers, shared by the Workday connection service and the ATS
// object services (candidate, job, application).
//
// Auth: "API Client for Integrations" + refresh token generated for an
// Integration System User (ISU):
//   POST https://{host}/ccx/oauth2/{tenant}/token
//   HTTP Basic client_id:client_secret, form body grant_type=refresh_token&refresh_token=...
//   -> { access_token, token_type: 'Bearer', expires_in? } (access tokens last about 1 hour)
// REST base: https://{host}/ccx/api/recruiting/{version}/{tenant}
// Pagination: limit (max 100) + offset, list envelope { total, data: [...] }.
//
// NOTE: the recruiting REST paths and fields come from a third-party OpenAPI
// derived from Workday's docs and are not verified against a real tenant; the
// recruiting API version is configurable (WORKDAY_RECRUITING_VERSION).
import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { connections as Connection } from '@prisma/client';
import axios, { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';

const EXPIRY_MARGIN_MS = 2 * 60 * 1000;
const PAGE_SIZE = 100; // Workday REST maximum
const MAX_PAGES = 1000;
// Workday does not always return expires_in; access tokens last about an hour.
const DEFAULT_TOKEN_SECONDS = 3600;

export const WORKDAY_RECRUITING_VERSION =
  process.env.WORKDAY_RECRUITING_VERSION || 'v4';

export type WorkdayCredentials = {
  host: string; // e.g. wd2-impl-services1.workday.com
  tenant: string; // e.g. acme_preview
  client_id: string;
  client_secret: string;
  refresh_token: string;
};

/** Accepts "wd2-impl-services1.workday.com", "https://wd2-impl-services1.workday.com/..." etc. */
export function normalizeWorkdayHost(input: string): string {
  const raw = String(input || '').trim();
  if (!raw) return '';
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).host;
  } catch {
    return raw.replace(/^https?:\/\//i, '').split('/')[0];
  }
}

export function workdayTokenUrl(creds: WorkdayCredentials): string {
  if (process.env.WORKDAY_TOKEN_URL) return process.env.WORKDAY_TOKEN_URL;
  return `https://${creds.host}/ccx/oauth2/${encodeURIComponent(
    creds.tenant,
  )}/token`;
}

export function workdayRecruitingBaseUrl(creds: WorkdayCredentials): string {
  if (process.env.WORKDAY_API_URL) return process.env.WORKDAY_API_URL;
  return `https://${creds.host}/ccx/api/recruiting/${WORKDAY_RECRUITING_VERSION}/${encodeURIComponent(
    creds.tenant,
  )}`;
}

export type WorkdayToken = {
  access_token: string;
  expires_in: number;
  refresh_token?: string; // only if Workday rotates it
};

export async function mintWorkdayToken(
  creds: WorkdayCredentials,
): Promise<WorkdayToken> {
  for (const k of ['host', 'tenant', 'client_id', 'client_secret', 'refresh_token'] as const) {
    if (!creds?.[k]) throw new ReferenceError(`Workday needs ${k}`);
  }
  const form = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: creds.refresh_token,
  });
  try {
    const res = await axios.post(workdayTokenUrl(creds), form.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      auth: { username: creds.client_id, password: creds.client_secret },
    });
    if (!res.data?.access_token) {
      throw new Error('Workday token response had no access_token');
    }
    return {
      access_token: res.data.access_token,
      expires_in: Number(res.data.expires_in) || DEFAULT_TOKEN_SECONDS,
      refresh_token: res.data.refresh_token,
    };
  } catch (error) {
    const e = error as AxiosError;
    if (e.response) {
      throw new Error(
        `Workday token request failed (${e.response.status}): ${JSON.stringify(
          e.response.data,
        )}`,
      );
    }
    throw error;
  }
}

export function readWorkdayCredentials(
  connection: Connection,
  crypto: EncryptionService,
): WorkdayCredentials {
  if (!connection.refresh_token) {
    throw new ReferenceError(
      `Workday connection ${connection.id_connection} has no stored credentials`,
    );
  }
  return JSON.parse(crypto.decrypt(connection.refresh_token));
}

/** Mint a fresh access token for the connection and store it (and a rotated refresh token, if any). */
export async function renewWorkdayToken(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
): Promise<string> {
  const creds = readWorkdayCredentials(connection, crypto);
  const token = await mintWorkdayToken(creds);
  const data: Record<string, any> = {
    access_token: crypto.encrypt(token.access_token),
    expiration_timestamp: new Date(Date.now() + token.expires_in * 1000),
    status: 'valid',
  };
  if (token.refresh_token && token.refresh_token !== creds.refresh_token) {
    data.refresh_token = crypto.encrypt(
      JSON.stringify({ ...creds, refresh_token: token.refresh_token }),
    );
  }
  await prisma.connections.update({
    where: { id_connection: connection.id_connection },
    data,
  });
  // keep the in-memory row in step for the rest of this request
  Object.assign(connection, data);
  return token.access_token;
}

export async function getWorkdayAccessToken(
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
  return renewWorkdayToken(prisma, crypto, connection);
}

export async function getWorkdayConnection(
  prisma: PrismaService,
  linkedUserId: string,
): Promise<Connection> {
  const connection = await prisma.connections.findFirst({
    where: {
      id_linked_user: linkedUserId,
      provider_slug: 'workday',
      vertical: 'ats',
    },
  });
  if (!connection) {
    throw new ReferenceError(
      `No Workday connection for linked user ${linkedUserId}`,
    );
  }
  return connection;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One Workday REST request relative to the connection's recruiting base URL. Renews once on 401, waits on 429. */
export async function workdayRequest<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  path: string,
  config: AxiosRequestConfig = {},
): Promise<AxiosResponse<T>> {
  const url = `${connection.account_url.replace(/\/$/, '')}/${path.replace(
    /^\//,
    '',
  )}`;
  let token = await getWorkdayAccessToken(prisma, crypto, connection);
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
        token = await renewWorkdayToken(prisma, crypto, connection);
        continue;
      }
      if (status === 429) {
        const retryAfter = Number(e.response.headers['retry-after']) || 10;
        await sleep(Math.min(retryAfter, 60) * 1000);
        continue;
      }
      if (e.response) {
        throw new Error(
          `Workday ${config.method || 'GET'} ${url} failed (${status}): ${JSON.stringify(
            e.response.data,
          )}`,
        );
      }
      throw error;
    }
  }
  throw new Error(`Workday ${url}: too many retries`);
}

/** All records of a Workday REST collection, paging with limit/offset. */
export async function workdayListAll<T = any>(
  prisma: PrismaService,
  crypto: EncryptionService,
  connection: Connection,
  path: string,
): Promise<T[]> {
  const out: T[] = [];
  let offset = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await workdayRequest<any>(
      prisma,
      crypto,
      connection,
      `${path}?limit=${PAGE_SIZE}&offset=${offset}`,
    );
    const body = res.data;
    const rows: T[] = Array.isArray(body) ? body : body?.data ?? [];
    out.push(...rows);
    const total = typeof body?.total === 'number' ? body.total : undefined;
    offset += rows.length;
    if (rows.length === 0) break;
    if (total !== undefined) {
      // Trust the reported total: the server may return fewer rows than asked for.
      if (offset >= total) break;
    } else if (rows.length < PAGE_SIZE) {
      break;
    }
  }
  return out;
}

/** Workday returns references as { id, descriptor }. */
export type WorkdayReference = { id: string; descriptor?: string | null };
