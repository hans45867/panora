import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { EnvironmentService } from '@@core/@core-services/environment/environment.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import { RetryHandler } from '@@core/@core-services/request-retry/retry.handler';
import { ConnectionsStrategiesService } from '@@core/connections-strategies/connections-strategies.service';
import { ConnectionUtils } from '@@core/connections/@utils';
import {
  AbstractBaseConnectionService,
  OAuthCallbackParams,
  PassthroughInput,
  RefreshParams,
} from '@@core/connections/@utils/types';
import { PassthroughResponse } from '@@core/passthrough/types';
import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthStrategy, OAuth2AuthData, providerToType } from '@panora/shared';
import { v4 as uuidv4 } from 'uuid';
import { ServiceRegistry } from '../registry.service';
import {
  BullhornStoredAuth,
  bullhornLoginInfo,
  bullhornRestLogin,
  exchangeBullhornCode,
  getBullhornSessionToken,
  renewBullhornSession,
  sessionExpiry,
} from './bullhorn.api';

// Bullhorn ATS over the REST API. OAuth 2.0 authorization code: the magic link
// asks for the user's Bullhorn API username (to find their data center), the
// browser signs in at Bullhorn, and the callback swaps the code for tokens,
// then logs in to REST for a BhRestToken session. The OAuth client id/secret
// are the project's BULLHORN_ATS_CLOUD_OAUTH connection strategy (or env).
@Injectable()
export class BullhornConnectionService extends AbstractBaseConnectionService {
  private readonly type: string;

  constructor(
    protected prisma: PrismaService,
    private logger: LoggerService,
    private env: EnvironmentService,
    protected cryptoService: EncryptionService,
    private registry: ServiceRegistry,
    private cService: ConnectionsStrategiesService,
    private connectionUtils: ConnectionUtils,
    private retryService: RetryHandler,
  ) {
    super(prisma, cryptoService);
    this.logger.setContext(BullhornConnectionService.name);
    this.registry.registerService('bullhorn', this);
    this.type = providerToType('bullhorn', 'ats', AuthStrategy.oauth2);
  }

  async passthrough(
    input: PassthroughInput,
    connectionId: string,
  ): Promise<PassthroughResponse> {
    try {
      const { headers } = input;
      const connection = await this.prisma.connections.findUnique({
        where: { id_connection: connectionId },
      });
      // Renew first if needed: renewal can change the restUrl the passthrough is built on.
      const token = await getBullhornSessionToken(
        this.prisma,
        this.cryptoService,
        connection,
      );
      const config = await this.constructPassthrough(input, connectionId);
      // constructPassthrough adds a Bearer header for oauth2 connectors;
      // Bullhorn REST only takes the BhRestToken session header.
      delete config.headers['Authorization'];
      config.headers = {
        ...config.headers,
        ...headers,
        BhRestToken: token,
      };
      return await this.retryService.makeRequest(
        {
          method: config.method,
          url: config.url,
          data: config.data,
          headers: config.headers,
        },
        'ats.bullhorn.passthrough',
        config.linkedUserId,
      );
    } catch (error) {
      throw error;
    }
  }

  async handleCallback(opts: OAuthCallbackParams) {
    try {
      const { linkedUserId, projectId, code } = opts;
      const username = String(opts.username ?? '').trim();
      if (!code) throw new BadRequestException('Bullhorn returned no authorization code');
      if (!username) {
        throw new BadRequestException(
          'Bullhorn needs the API username to find the right data center',
        );
      }

      const CREDENTIALS = (await this.cService.getCredentials(
        projectId,
        this.type,
      )) as OAuth2AuthData;
      if (!CREDENTIALS?.CLIENT_ID || !CREDENTIALS?.CLIENT_SECRET) {
        throw new BadRequestException(
          'No Bullhorn OAuth client is configured for this project (BULLHORN_ATS_CLOUD_OAUTH)',
        );
      }

      // Must equal the redirect_uri the magic link sent to /oauth/authorize.
      const REDIRECT_URI = `${
        this.env.getDistributionMode() == 'selfhost'
          ? this.env.getTunnelIngress()
          : this.env.getPanoraBaseUrl()
      }/connections/oauth/callback`;

      let stored: BullhornStoredAuth;
      let session: { BhRestToken: string; restUrl: string };
      try {
        const info = await bullhornLoginInfo(username);
        const token = await exchangeBullhornCode(
          info.oauth_url,
          code,
          CREDENTIALS.CLIENT_ID,
          CREDENTIALS.CLIENT_SECRET,
          REDIRECT_URI,
        );
        session = await bullhornRestLogin(info.rest_login_url, token.access_token);
        stored = {
          username,
          ...info,
          client_id: CREDENTIALS.CLIENT_ID,
          client_secret: CREDENTIALS.CLIENT_SECRET,
          refresh_token: token.refresh_token,
        };
      } catch (error) {
        // A wrong username, a used/expired code or a rejected client are client errors.
        throw new BadRequestException(
          `Could not connect to Bullhorn: ${(error as Error)?.message ?? error}`,
        );
      }

      const tokenData = {
        access_token: this.cryptoService.encrypt(session.BhRestToken),
        refresh_token: this.cryptoService.encrypt(JSON.stringify(stored)),
        expiration_timestamp: sessionExpiry(),
        account_url: session.restUrl,
        status: 'valid',
      };

      const isNotUnique = await this.prisma.connections.findFirst({
        where: {
          id_linked_user: linkedUserId,
          provider_slug: 'bullhorn',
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
          provider_slug: 'bullhorn',
          vertical: 'ats',
          token_type: 'oauth2',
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

  // Called by Panora's token refresh cron (every 30 minutes for Bullhorn, as its
  // sessions are short): rotates the refresh token and opens a new session.
  async handleTokenRefresh(opts: RefreshParams) {
    try {
      const connection = await this.prisma.connections.findUnique({
        where: { id_connection: opts.connectionId },
      });
      await renewBullhornSession(this.prisma, this.cryptoService, connection);
    } catch (error) {
      this.logger.error(
        `Bullhorn session renewal failed for ${opts.connectionId}: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
