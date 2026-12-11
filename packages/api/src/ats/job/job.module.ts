import { EncryptionService } from '@@core/@core-services/encryption/encryption.service';
import { LoggerService } from '@@core/@core-services/logger/logger.service';
import { WebhookService } from '@@core/@core-services/webhooks/panora-webhooks/webhook.service';
import { ConnectionUtils } from '@@core/connections/@utils';
import { FieldMappingService } from '@@core/field-mapping/field-mapping.service';
import { Module } from '@nestjs/common';
import { JobController } from './job.controller';
import { JobService } from './services/job.service';
import { ServiceRegistry } from './services/registry.service';
import { SyncService } from './sync/sync.service';
import { IngestDataService } from '@@core/@core-services/unification/ingest-data.service';
import { AshbyService } from './services/ashby';
import { GreenhouseService } from './services/greenhouse';
import { WorkdayService } from './services/workday';
import { BullhornService } from './services/bullhorn';
import { BullhornJobMapper } from './services/bullhorn/mappers';
import { WorkdayJobMapper } from './services/workday/mappers';
import { GreenhouseJobMapper } from './services/greenhouse/mappers';

import { BullQueueModule } from '@@core/@core-services/queues/queue.module';

import { CoreUnification } from '@@core/@core-services/unification/core-unification.service';
import { AshbyJobMapper } from './services/ashby/mappers';
import { Utils } from '@ats/@lib/@utils';

@Module({
  controllers: [JobController],
  providers: [
    CoreUnification,

    JobService,

    SyncService,
    WebhookService,

    ServiceRegistry,

    IngestDataService,

    AshbyJobMapper,
    GreenhouseJobMapper,
    WorkdayJobMapper,
    BullhornJobMapper,
    Utils,
    /* PROVIDERS SERVICES */
    AshbyService,
    GreenhouseService,
    WorkdayService,
    BullhornService,
  ],
  exports: [SyncService],
})
export class JobModule {}
