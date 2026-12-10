import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IApplicationMapper } from '@ats/application/types';
import {
  UnifiedAtsApplicationInput,
  UnifiedAtsApplicationOutput,
} from '@ats/application/types/model.unified';
import { Injectable } from '@nestjs/common';
import {
  GreenhouseApplicationInput,
  GreenhouseApplicationOutput,
} from './types';

@Injectable()
export class GreenhouseApplicationMapper implements IApplicationMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService(
      'ats',
      'application',
      'greenhouse',
      this,
    );
  }

  async desunify(
    source: UnifiedAtsApplicationInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<GreenhouseApplicationInput> {
    throw new Error('Creating applications is not supported for Greenhouse');
  }

  async unify(
    source: GreenhouseApplicationOutput | GreenhouseApplicationOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsApplicationOutput | UnifiedAtsApplicationOutput[]> {
    if (!Array.isArray(source)) {
      return this.mapSingle(source, connectionId, customFieldMappings);
    }
    return Promise.all(
      source.map((a) => this.mapSingle(a, connectionId, customFieldMappings)),
    );
  }

  private async mapSingle(
    app: GreenhouseApplicationOutput,
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsApplicationOutput> {
    const field_mappings: Record<string, any> = {};
    for (const mapping of customFieldMappings || []) {
      const cf = app.custom_fields?.[mapping.remote_id];
      if (cf !== undefined) field_mappings[mapping.slug] = cf?.value ?? cf;
    }
    // Candidate and job links resolve to Panora UUIDs when those objects are
    // already synced for this connection (jobs and candidates sync first).
    const candidate_id =
      app.candidate_id != null
        ? await this.utils.getCandidateUuidFromRemoteId(
            String(app.candidate_id),
            connectionId,
          )
        : null;
    const job_id =
      app.job_id != null
        ? await this.utils.getJobUuidFromRemoteId(
            String(app.job_id),
            connectionId,
          )
        : null;
    return {
      remote_id: String(app.id),
      remote_data: app,
      field_mappings,
      // Harvest v3 has no applied_at; the application's creation time is the closest.
      applied_at: app.created_at ?? null,
      rejected_at: app.rejected_at ?? null,
      offers: [],
      // source_id / stage_id / rejection_reason_id are Greenhouse ids and stay in remote_data;
      // the Panora columns for stage and credited_to expect Panora UUIDs.
      source: null,
      credited_to: null,
      current_stage: null,
      reject_reason: null,
      candidate_id: candidate_id ?? null,
      job_id: job_id ?? null,
    };
  }
}
