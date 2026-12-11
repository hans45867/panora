import { bullhornDate } from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IApplicationMapper } from '@ats/application/types';
import {
  UnifiedAtsApplicationInput,
  UnifiedAtsApplicationOutput,
} from '@ats/application/types/model.unified';
import { Injectable } from '@nestjs/common';
import { BullhornApplicationInput, BullhornApplicationOutput } from './types';

@Injectable()
export class BullhornApplicationMapper implements IApplicationMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'application', 'bullhorn', this);
  }

  async desunify(
    source: UnifiedAtsApplicationInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<BullhornApplicationInput> {
    throw new Error('Creating applications is not supported for Bullhorn');
  }

  async unify(
    source: BullhornApplicationOutput | BullhornApplicationOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsApplicationOutput | UnifiedAtsApplicationOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source, connectionId);
    return Promise.all(source.map((a) => this.mapSingle(a, connectionId)));
  }

  private async mapSingle(
    app: BullhornApplicationOutput,
    connectionId: string,
  ): Promise<UnifiedAtsApplicationOutput> {
    // Job orders and candidates sync first, so these resolve to Panora UUIDs.
    const candidate_id = app.candidate?.id
      ? await this.utils.getCandidateUuidFromRemoteId(String(app.candidate.id), connectionId)
      : null;
    const job_id = app.jobOrder?.id
      ? await this.utils.getJobUuidFromRemoteId(String(app.jobOrder.id), connectionId)
      : null;
    const rejected = /reject/i.test(app.status ?? '');
    return {
      remote_id: String(app.id),
      remote_data: app,
      field_mappings: {},
      applied_at: bullhornDate(app.dateAdded),
      // Bullhorn keeps no rejection date; the status says it was rejected.
      rejected_at: null,
      offers: [],
      source: app.source ?? null,
      credited_to: null,
      // current_stage is a Panora stage UUID column; the status text stays in remote_data.
      current_stage: null,
      reject_reason: rejected ? app.status : null,
      candidate_id: candidate_id ?? null,
      job_id: job_id ?? null,
      remote_created_at: bullhornDate(app.dateAdded),
      remote_modified_at: bullhornDate(app.dateLastModified),
    };
  }
}
