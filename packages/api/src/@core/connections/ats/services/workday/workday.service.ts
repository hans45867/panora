import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { RetryHandler } from '@@core/@core-services/request-retry/retry.handler';
import { ConnectionUtils } from '@@core/connections/@utils';
import {
  AbstractBaseConnectionService,
  APIKeyCallbackParams,
  PassthroughInput,
  RefreshParams,
} from '@@core/connections/@utils/types';
import { PassthroughResponse } from '@@core/passthrough/types';
import { BadRequestException, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { ServiceRegistry } from '../registry.service';
import {
  WorkdayCredentials,
  getWorkdayAccessToken,
  mintWorkdayToken,
  normalizeWorkdayHost,
  renewWorkdayToken,
  workdayRecruitingBaseUrl,
} from './workday.api';

// Workday Recruiting over the REST API, per tenant. The magic link asks for the
// tenant's host and name, plus the "API Client for Integrations" client id/secret
// and the refresh token generated for the Integration System User (ISU).
@Injectable()
export class WorkdayConnectionService extends AbstractBaseConnectionService {
  constructor(
    protected prisma: PrismaService,
    private logger: LoggerService,
    protected cryptoService: EncryptionService,
    private registry: ServiceRegistry,
    private connectionUtils: ConnectionUtils,
    private retryService: RetryHandler,
  ) {
    super(prisma, cryptoService);
    this.logger.setContext(WorkdayConnectionService.name);
    this.registry.registerService('workday', this);
  }

  async passthrough(
    input: PassthroughInput,
    connectionId: string,
  ): Promise<PassthroughResponse> {
    try {
      const { headers } = input;
      const config = await this.constructPassthrough(input, connectionId);
      const connection = await this.prisma.connections.findUnique({
        where: { id_connection: connectionId },
      });
      const token = await getWorkdayAccessToken(
        this.prisma,
        this.cryptoService,
        connection,
      );
      // constructPassthrough adds an 'api-key' header for api_key connectors;
      // Workday only takes the Bearer token.
      delete config.headers['api-key'];
      config.headers = {
        ...config.headers,
        ...headers,
        Authorization: `Bearer ${token}`,
      };
      return await this.retryService.makeRequest(
        {
          method: config.method,
          url: config.url,
          data: config.data,
          headers: config.headers,
        },
        'ats.workday.passthrough',
        config.linkedUserId,
      );
    } catch (error) {
      throw error;
    }
  }

  async handleCallback(opts: APIKeyCallbackParams) {
    try {
      const { linkedUserId, projectId, body } = opts;
      const creds: WorkdayCredentials = {
        host: normalizeWorkdayHost(body?.host),
        tenant: String(body?.tenant ?? '').trim(),
        client_id: String(body?.client_id ?? '').trim(),
        client_secret: String(body?.client_secret ?? '').trim(),
        refresh_token: String(body?.refresh_token ?? '').trim(),
      };
      // Validate now, so wrong tenant details or credentials fail at connect time.
      let token: Awaited<ReturnType<typeof mintWorkdayToken>>;
      try {
        token = await mintWorkdayToken(creds);
      } catch (error) {
        // Missing fields, a wrong host/tenant or rejected credentials are a
        // client error, not a server error.
        throw new BadRequestException(
          `Could not connect to Workday with these tenant details: ${
            (error as Error)?.message ?? error
          }`,
        );
      }
      const stored = token.refresh_token
        ? { ...creds, refresh_token: token.refresh_token }
        : creds;
      const tokenData = {
        access_token: this.cryptoService.encrypt(token.access_token),
        refresh_token: this.cryptoService.encrypt(JSON.stringify(stored)),
        expiration_timestamp: new Date(Date.now() + token.expires_in * 1000),
        account_url: workdayRecruitingBaseUrl(creds),
        status: 'valid',
      };

      const isNotUnique = await this.prisma.connections.findFirst({
        where: {
          id_linked_user: linkedUserId,
          provider_slug: 'workday',
          vertical: 'ats',
        },
      });
      if (isNotUnique) {
        return await this.prisma.connections.update({
          where: { id_connection: isNotUnique.id_connection },
          data: { ...tokenData, created_at: new Date() },
        });
      }
      return await this.prisma.connections.create({
        data: {
          ...tokenData,
          id_connection: uuidv4(),
          connection_token: uuidv4(),
          provider_slug: 'workday',
          vertical: 'ats',
          token_type: 'oauth2_refresh_token',
          created_at: new Date(),
          projects: { connect: { id_project: projectId } },
          linked_users: {
            connect: {
              id_linked_user: await this.connectionUtils.getLinkedUserId(
                projectId,
                linkedUserId,
              ),
            },
          },
        },
      });
    } catch (error) {
      throw error;
    }
  }

  // Called by Panora's token refresh cron (connections expiring within 48h).
  async handleTokenRefresh(opts: RefreshParams) {
    try {
      const connection = await this.prisma.connections.findUnique({
        where: { id_connection: opts.connectionId },
      });
      await renewWorkdayToken(this.prisma, this.cryptoService, connection);
    } catch (error) {
      this.logger.error(
        `Workday token renewal failed for ${opts.connectionId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
