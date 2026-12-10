import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  getWorkdayConnection,
  workdayListAll,
  workdayRequest,
} from '@@core/connections/ats/services/workday/workday.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { ICandidateService } from '@ats/candidate/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { WorkdayCandidateInput, WorkdayCandidateOutput } from './types';

@Injectable()
export class WorkdayService implements ICandidateService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.candidate.toUpperCase() + ':' + WorkdayService.name,
    );
    this.registry.registerService('workday', this);
  }

  async addCandidate(
    candidateData: WorkdayCandidateInput,
    linkedUserId: string,
  ): Promise<ApiResponse<WorkdayCandidateOutput>> {
    const connection = await getWorkdayConnection(this.prisma, linkedUserId);
    const resp = await workdayRequest<any>(
      this.prisma,
      this.cryptoService,
      connection,
      'candidates',
      { method: 'POST', data: candidateData },
    );
    // Some Workday endpoints wrap the created object; accept both shapes.
    const created: WorkdayCandidateOutput = resp.data?.data ?? resp.data;
    return {
      data: { ...candidateData, ...created },
      message: 'Workday candidate created',
      statusCode: 201,
    };
  }

  async sync(data: SyncParam): Promise<ApiResponse<WorkdayCandidateOutput[]>> {
    const connection = await getWorkdayConnection(
      this.prisma,
      data.linkedUserId,
    );
    const candidates = await workdayListAll<WorkdayCandidateOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'candidates',
    );
    this.logger.log(`Synced ${candidates.length} workday candidates`);
    return {
      data: candidates,
      message: 'Workday candidates retrieved',
      statusCode: 200,
    };
  }
}
