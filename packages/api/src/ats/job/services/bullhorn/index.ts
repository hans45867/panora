import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  bullhornQueryAll,
  getBullhornConnection,
} from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { IJobService } from '@ats/job/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { BULLHORN_JOB_FIELDS, BullhornJobOutput } from './types';

@Injectable()
export class BullhornService implements IJobService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.job.toUpperCase() + ':' + BullhornService.name,
    );
    this.registry.registerService('bullhorn', this);
  }

  async sync(data: SyncParam): Promise<ApiResponse<BullhornJobOutput[]>> {
    const connection = await getBullhornConnection(
      this.prisma,
      data.linkedUserId,
    );
    const jobs = await bullhornQueryAll<BullhornJobOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'JobOrder',
      BULLHORN_JOB_FIELDS,
      'isDeleted=false',
    );
    this.logger.log(`Synced ${jobs.length} bullhorn job orders`);
    return {
      data: jobs,
      message: 'Bullhorn job orders retrieved',
      statusCode: 200,
    };
  }
}
