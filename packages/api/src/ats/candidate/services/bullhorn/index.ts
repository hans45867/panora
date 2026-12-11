import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { PrismaService } from '@@core/@core-services/prisma/prisma.service';
import {
  bullhornQueryAll,
  bullhornRequest,
  getBullhornConnection,
} from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { ApiResponse } from '@@core/utils/types';
import { SyncParam } from '@@core/utils/types/interface';
import { AtsObject } from '@ats/@lib/@types';
import { ICandidateService } from '@ats/candidate/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import {
  BULLHORN_CANDIDATE_FIELDS,
  BullhornCandidateInput,
  BullhornCandidateOutput,
} from './types';

@Injectable()
export class BullhornService implements ICandidateService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.candidate.toUpperCase() + ':' + BullhornService.name,
    );
    this.registry.registerService('bullhorn', this);
  }

  async addCandidate(
    candidateData: BullhornCandidateInput,
    linkedUserId: string,
  ): Promise<ApiResponse<BullhornCandidateOutput>> {
    const connection = await getBullhornConnection(this.prisma, linkedUserId);
    // Bullhorn creates entities with PUT and answers { changedEntityId, changeType: 'INSERT' }.
    const created = await bullhornRequest<any>(
      this.prisma,
      this.cryptoService,
      connection,
      'entity/Candidate',
      { method: 'PUT', data: candidateData },
    );
    const id = created.data?.changedEntityId;
    if (!id) {
      throw new Error(
        `Bullhorn did not return the new candidate id: ${JSON.stringify(created.data)}`,
      );
    }
    // Read it back so the stored copy has the same fields as a sync.
    const res = await bullhornRequest<any>(
      this.prisma,
      this.cryptoService,
      connection,
      `entity/Candidate/${id}?fields=${BULLHORN_CANDIDATE_FIELDS}`,
    );
    return {
      data: res.data?.data ?? { id, ...candidateData },
      message: 'Bullhorn candidate created',
      statusCode: 201,
    };
  }

  async sync(data: SyncParam): Promise<ApiResponse<BullhornCandidateOutput[]>> {
    const connection = await getBullhornConnection(
      this.prisma,
      data.linkedUserId,
    );
    const candidates = await bullhornQueryAll<BullhornCandidateOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'Candidate',
      BULLHORN_CANDIDATE_FIELDS,
      'isDeleted=false',
    );
    this.logger.log(`Synced ${candidates.length} bullhorn candidates`);
    return {
      data: candidates,
      message: 'Bullhorn candidates retrieved',
      statusCode: 200,
    };
  }
}
