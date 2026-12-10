import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  getGreenhouseConnection,
  greenhouseListAll,
} from '@@core/connections/ats/services/greenhouse/greenhouse.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { IApplicationService } from '@ats/application/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import {
  GreenhouseApplicationInput,
  GreenhouseApplicationOutput,
} from './types';

@Injectable()
export class GreenhouseService implements IApplicationService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.application.toUpperCase() + ':' + GreenhouseService.name,
    );
    this.registry.registerService('greenhouse', this);
  }

  async addApplication(
    applicationData: GreenhouseApplicationInput,
    linkedUserId: string,
  ): Promise<ApiResponse<GreenhouseApplicationOutput>> {
    throw new Error('Creating applications is not supported for Greenhouse');
  }

  async sync(
    data: SyncParam,
  ): Promise<ApiResponse<GreenhouseApplicationOutput[]>> {
    const connection = await getGreenhouseConnection(
      this.prisma,
      data.linkedUserId,
    );
    const applications = await greenhouseListAll<GreenhouseApplicationOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'applications',
    );
    this.logger.log(`Synced ${applications.length} greenhouse applications`);
    return {
      data: applications,
      message: 'Greenhouse applications retrieved',
      statusCode: 200,
    };
  }
}
