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
import { IApplicationService } from '@ats/application/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import {
  BULLHORN_APPLICATION_FIELDS,
  BullhornApplicationInput,
  BullhornApplicationOutput,
} from './types';

@Injectable()
export class BullhornService implements IApplicationService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.application.toUpperCase() + ':' + BullhornService.name,
    );
    this.registry.registerService('bullhorn', this);
  }

  async addApplication(
    applicationData: BullhornApplicationInput,
    linkedUserId: string,
  ): Promise<ApiResponse<BullhornApplicationOutput>> {
    throw new Error('Creating applications is not supported for Bullhorn');
  }

  async sync(
    data: SyncParam,
  ): Promise<ApiResponse<BullhornApplicationOutput[]>> {
    const connection = await getBullhornConnection(
      this.prisma,
      data.linkedUserId,
    );
    const applications = await bullhornQueryAll<BullhornApplicationOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'JobSubmission',
      BULLHORN_APPLICATION_FIELDS,
      'isDeleted=false',
    );
    this.logger.log(`Synced ${applications.length} bullhorn job submissions`);
    return {
      data: applications,
      message: 'Bullhorn job submissions retrieved',
      statusCode: 200,
    };
  }
}
