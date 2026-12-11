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
import { IOfferService } from '@ats/offer/types';
import { Injectable } from '@nestjs/common';
import { ServiceRegistry } from '../registry.service';
import { BULLHORN_OFFER_FIELDS, BullhornOfferOutput } from './types';

@Injectable()
export class BullhornService implements IOfferService {
  constructor(
    private prisma: PrismaService,
    private logger: LoggerService,
    private cryptoService: EncryptionService,
    private registry: ServiceRegistry,
  ) {
    this.logger.setContext(
      AtsObject.offer.toUpperCase() + ':' + BullhornService.name,
    );
    this.registry.registerService('bullhorn', this);
  }

  async sync(data: SyncParam): Promise<ApiResponse<BullhornOfferOutput[]>> {
    const connection = await getBullhornConnection(
      this.prisma,
      data.linkedUserId,
    );
    // Placement has no isDeleted flag.
    const placements = await bullhornQueryAll<BullhornOfferOutput>(
      this.prisma,
      this.cryptoService,
      connection,
      'Placement',
      BULLHORN_OFFER_FIELDS,
    );
    this.logger.log(`Synced ${placements.length} bullhorn placements`);
    return {
      data: placements,
      message: 'Bullhorn placements retrieved',
      statusCode: 200,
    };
  }
}
