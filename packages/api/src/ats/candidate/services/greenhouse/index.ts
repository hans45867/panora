import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  getGreenhouseConnection,
  greenhouseListAll,
  greenhouseRequest,
} from '@@core/connections/ats/services/greenhouse/greenhouse.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { ICandidateService } from '@ats/candidate/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { GreenhouseCandidateInput, GreenhouseCandidateOutput } from './types';

@Injectable()
export class GreenhouseService implements ICandidateService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.candidate.toUpperCase() + ':' + GreenhouseService.name,
    );
    this.registry.registerService('greenhouse', this);
  }

  async addCandidate(
    candidateData: GreenhouseCandidateInput,
    linkedUserId: string,
  ): Promise<ApiResponse<GreenhouseCandidateOutput>> {
    const connection = await getGreenhouseConnection(this.prisma, linkedUserId);
    // POST /v3/candidates -> 201 { candidate, application }
    const resp = await greenhouseRequest<{
      candidate: GreenhouseCandidateOutput;
    }>(this.prisma, this.cryptoService, connection, 'candidates', {
      method: 'POST',
      data: candidateData,
    });
    return {
      data: resp.data.candidate,
      message: 'Greenhouse candidate created',
      statusCode: 201,
    };
  }

  async sync(data: SyncParam): Promise<ApiResponse<GreenhouseCandidateOutput[]>> {
    const connection = await getGreenhouseConnection(
      this.prisma,
      data.linkedUserId,
    );
    const candidates = await greenhouseListAll<GreenhouseCandidateOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'candidates',
    );
    this.logger.log(`Synced ${candidates.length} greenhouse candidates`);
    return {
      data: candidates,
      message: 'Greenhouse candidates retrieved',
      statusCode: 200,
    };
  }
}
