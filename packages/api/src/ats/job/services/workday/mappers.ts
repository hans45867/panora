import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IJobMapper } from '@ats/job/types';
import {
  UnifiedAtsJobInput,
  UnifiedAtsJobOutput,
} from '@ats/job/types/model.unified';
import { Injectable } from '@nestjs/common';
import { WorkdayJobInput, WorkdayJobOutput } from './types';

const text = (v: any): string | null =>
  v == null ? null : typeof v === 'object' ? v.descriptor ?? v.id ?? null : String(v);

// Workday requisition status -> Panora job status
const STATUS: Record<string, string> = {
  open: 'OPEN',
  filled: 'CLOSED',
  closed: 'CLOSED',
  frozen: 'PENDING',
  draft: 'DRAFT',
};

@Injectable()
export class WorkdayJobMapper implements IJobMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'job', 'workday', this);
  }

  async desunify(
    source: UnifiedAtsJobInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<WorkdayJobInput> {
    throw new Error('Creating jobs is not supported for Workday');
  }

  async unify(
    source: WorkdayJobOutput | WorkdayJobOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsJobOutput | UnifiedAtsJobOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source);
    return source.map((j) => this.mapSingle(j));
  }

  private mapSingle(job: WorkdayJobOutput): UnifiedAtsJobOutput {
    const status = text(job.status);
    return {
      remote_id: String(job.id),
      remote_data: job,
      field_mappings: {},
      name: job.title ?? job.descriptor ?? null,
      description: job.jobDescription ?? null,
      code: job.requisitionNumber ?? null,
      status: status ? STATUS[status.toLowerCase()] ?? status.toUpperCase() : null,
      type: 'REQUISITION',
      confidential: null,
      // Hiring manager, recruiter, organization and location are Workday
      // references; their ids/names stay in remote_data.
      departments: [],
      offices: [],
      managers: [],
      recruiters: [],
      remote_created_at: job.createdOn ?? null,
      remote_updated_at: job.updatedOn ?? null,
    };
  }
}
