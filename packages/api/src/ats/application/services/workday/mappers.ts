import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IApplicationMapper } from '@ats/application/types';
import {
  UnifiedAtsApplicationInput,
  UnifiedAtsApplicationOutput,
} from '@ats/application/types/model.unified';
import { Injectable } from '@nestjs/common';
import { WorkdayApplicationInput, WorkdayApplicationOutput } from './types';

const text = (v: any): string | null =>
  v == null ? null : typeof v === 'object' ? v.descriptor ?? v.id ?? null : String(v);

@Injectable()
export class WorkdayApplicationMapper implements IApplicationMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'application', 'workday', this);
  }

  async desunify(
    source: UnifiedAtsApplicationInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<WorkdayApplicationInput> {
    throw new Error('Creating applications is not supported for Workday');
  }

  async unify(
    source: WorkdayApplicationOutput | WorkdayApplicationOutput[],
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
    app: WorkdayApplicationOutput,
    connectionId: string,
  ): Promise<UnifiedAtsApplicationOutput> {
    // Candidates and requisitions sync first, so these resolve to Panora UUIDs.
    const candidate_id = app.candidate?.id
      ? await this.utils.getCandidateUuidFromRemoteId(String(app.candidate.id), connectionId)
      : null;
    const job_id = app.jobRequisition?.id
      ? await this.utils.getJobUuidFromRemoteId(String(app.jobRequisition.id), connectionId)
      : null;
    return {
      remote_id: String(app.id),
      remote_data: app,
      field_mappings: {},
      applied_at: app.appliedOn ?? null,
      rejected_at: null,
      offers: [],
      source: text(app.source),
      credited_to: null,
      // current_stage is a Panora stage UUID column; Workday's stage name stays in remote_data.
      current_stage: null,
      reject_reason: app.isDispositioned ? text(app.dispositionReason) : null,
      candidate_id: candidate_id ?? null,
      job_id: job_id ?? null,
    };
  }
}
