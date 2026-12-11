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
import { CONNECTORS_METADATA } from '@panora/shared';
import { v4 as uuidv4 } from 'uuid';
import { ServiceRegistry } from '../registry.service';
import {
  GreenhouseCredentials,
  getGreenhouseAccessToken,
  mintGreenhouseToken,
  renewGreenhouseToken,
} from './greenhouse.api';

// Greenhouse Harvest API v3, authenticated with a "Harvest V3 (OAuth)" custom
// integration credential (OAuth2 client credentials). The magic link asks for
// client_id and client_secret; an optional user_id (Greenhouse numeric user id to
// act as) can be passed when calling /connections/basicorapikey/callback directly.
@Injectable()
export class GreenhouseConnectionService extends AbstractBaseConnectionService {
  constructor(
    protected prisma: PrismaService,
    private logger: LoggerService,
    protected cryptoService: EncryptionService,
    private registry: ServiceRegistry,
    private connectionUtils: ConnectionUtils,
    private retryService: RetryHandler,
  ) {
    super(prisma, cryptoService);
    this.logger.setContext(GreenhouseConnectionService.name);
    this.registry.registerService('greenhouse', this);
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
      const token = await getGreenhouseAccessToken(
        this.prisma,
        this.cryptoService,
        connection,
      );
      // constructPassthrough adds an 'api-key' header for api_key connectors;
      // Greenhouse v3 only takes the Bearer token.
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
        'ats.greenhouse.passthrough',
        config.linkedUserId,
      );
    } catch (error) {
      throw error;
    }
  }

  async handleCallback(opts: APIKeyCallbackParams) {
    try {
      const { linkedUserId, projectId, body } = opts;
      const creds: GreenhouseCredentials = {
        client_id: String(body?.client_id ?? '').trim(),
        client_secret: String(body?.client_secret ?? '').trim(),
        ...(body?.user_id ? { user_id: String(body.user_id).trim() } : {}),
      };
      // Validate the credentials now, so a bad client id/secret fails at connect time.
      let token: Awaited<ReturnType<typeof mintGreenhouseToken>>;
      try {
        token = await mintGreenhouseToken(creds);
      } catch (error) {
        // Missing or rejected credentials are a client error, not a server error.
        throw new BadRequestException(
          `Could not connect to Greenhouse with these credentials: ${
            (error as Error)?.message ?? error
          }`,
        );
      }
      const tokenData = {
        access_token: this.cryptoService.encrypt(token.access_token),
        refresh_token: this.cryptoService.encrypt(JSON.stringify(creds)),
        expiration_timestamp: new Date(Date.now() + token.expires_in * 1000),
        // GREENHOUSE_API_URL overrides the Harvest base URL (sandbox/testing).
        account_url:
          process.env.GREENHOUSE_API_URL ||
          (CONNECTORS_METADATA['ats']['greenhouse'].urls.apiUrl as string),
        status: 'valid',
      };

      const isNotUnique = await this.prisma.connections.findFirst({
        where: {
          id_linked_user: linkedUserId,
          provider_slug: 'greenhouse',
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
          provider_slug: 'greenhouse',
          vertical: 'ats',
          token_type: 'oauth2_client_credentials',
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

  // Called by Panora's token refresh cron (connections expiring within 48h):
  // client credentials have no refresh token, so mint a new access token.
  async handleTokenRefresh(opts: RefreshParams) {
    try {
      const connection = await this.prisma.connections.findUnique({
        where: { id_connection: opts.connectionId },
      });
      await renewGreenhouseToken(this.prisma, this.cryptoService, connection);
    } catch (error) {
      this.logger.error(
        `Greenhouse token renewal failed for ${opts.connectionId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
