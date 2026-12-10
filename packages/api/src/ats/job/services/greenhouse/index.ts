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
import { IJobService } from '@ats/job/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { GreenhouseJobOutput } from './types';

@Injectable()
export class GreenhouseService implements IJobService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.job.toUpperCase() + ':' + GreenhouseService.name,
    );
    this.registry.registerService('greenhouse', this);
  }

  async sync(data: SyncParam): Promise<ApiResponse<GreenhouseJobOutput[]>> {
    const connection = await getGreenhouseConnection(
      this.prisma,
      data.linkedUserId,
    );
    const jobs = await greenhouseListAll<GreenhouseJobOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'jobs',
    );
    this.logger.log(`Synced ${jobs.length} greenhouse jobs`);
    return {
      data: jobs,
      message: 'Greenhouse jobs retrieved',
      statusCode: 200,
    };
  }
}
