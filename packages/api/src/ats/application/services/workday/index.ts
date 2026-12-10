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
import { IApplicationService } from '@ats/application/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { WorkdayApplicationInput, WorkdayApplicationOutput } from './types';

@Injectable()
export class WorkdayService implements IApplicationService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.application.toUpperCase() + ':' + WorkdayService.name,
    );
    this.registry.registerService('workday', this);
  }

  async addApplication(
    applicationData: WorkdayApplicationInput,
    linkedUserId: string,
  ): Promise<ApiResponse<WorkdayApplicationOutput>> {
    throw new Error('Creating applications is not supported for Workday');
  }

  async sync(
    data: SyncParam,
  ): Promise<ApiResponse<WorkdayApplicationOutput[]>> {
    const connection = await getWorkdayConnection(
      this.prisma,
      data.linkedUserId,
    );
    const applications = await workdayListAll<WorkdayApplicationOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'jobApplications',
    );
    this.logger.log(`Synced ${applications.length} workday job applications`);
    return {
      data: applications,
      message: 'Workday job applications retrieved',
      statusCode: 200,
    };
  }
}
