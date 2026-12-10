import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  getWorkdayConnection,
  workdayListAll,
} from '@@core/connections/ats/services/workday/workday.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { IJobService } from '@ats/job/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { WorkdayJobOutput } from './types';

@Injectable()
export class WorkdayService implements IJobService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.job.toUpperCase() + ':' + WorkdayService.name,
    );
    this.registry.registerService('workday', this);
  }

  async sync(data: SyncParam): Promise<ApiResponse<WorkdayJobOutput[]>> {
    const connection = await getWorkdayConnection(
      this.prisma,
      data.linkedUserId,
    );
    const jobs = await workdayListAll<WorkdayJobOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'jobRequisitions',
    );
    this.logger.log(`Synced ${jobs.length} workday job requisitions`);
    return {
      data: jobs,
      message: 'Workday job requisitions retrieved',
      statusCode: 200,
    };
  }
}
