import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { WebhookService } from '@@core/@core-services/webhooks/panora-webhooks/webhook.service';
import { ConnectionUtils } from '@@core/connections/@utils';
import { FieldMappingService } from '@@core/field-mapping/field-mapping.service';
import { Module } from '@nestjs/common';
import { OfferController } from './offer.controller';
import { OfferService } from './services/offer.service';
import { ServiceRegistry } from './services/registry.service';
import { SyncService } from './sync/sync.service';
import { IngestDataService } from '@@core/@core-services/unification/ingest-data.service';
import { AshbyService } from './services/ashby';
import { BullhornService } from './services/bullhorn';
import { BullhornOfferMapper } from './services/bullhorn/mappers';

import { BullQueueModule } from '@@core/@core-services/queues/queue.module';

import { CoreUnification } from '@@core/@core-services/unification/core-unification.service';
import { AshbyOfferMapper } from './services/ashby/mappers';
import { Utils } from '@ats/@lib/@utils';

@Module({
  controllers: [OfferController],
  providers: [
    OfferService,

    CoreUnification,

    SyncService,
    WebhookService,

    ServiceRegistry,

    IngestDataService,
    Utils,

    AshbyOfferMapper,
    BullhornOfferMapper,
    /* PROVIDERS SERVICES */
    AshbyService,
    BullhornService,
  ],
  exports: [SyncService],
})
export class OfferModule {}
