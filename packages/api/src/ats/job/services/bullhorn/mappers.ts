import { bullhornDate } from '@@core/connections/ats/services/bullhorn/bullhorn.api';
import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IJobMapper } from '@ats/job/types';
import {
  UnifiedAtsJobInput,
  UnifiedAtsJobOutput,
} from '@ats/job/types/model.unified';
import { Injectable } from '@nestjs/common';
import { BullhornJobInput, BullhornJobOutput } from './types';

// JobOrder.status is free text per corporation; isOpen is the reliable signal.
function jobStatus(job: BullhornJobOutput): string | null {
  const s = (job.status ?? '').toLowerCase();
  if (/archive/.test(s)) return 'ARCHIVED';
  if (/draft/.test(s)) return 'DRAFT';
  if (job.isOpen === true) return 'OPEN';
  if (job.isOpen === false) return 'CLOSED';
  return job.status ? job.status.toUpperCase() : null;
}

@Injectable()
export class BullhornJobMapper implements IJobMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'job', 'bullhorn', this);
  }

  async desunify(
    source: UnifiedAtsJobInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<BullhornJobInput> {
    throw new Error('Creating jobs is not supported for Bullhorn');
  }

  async unify(
    source: BullhornJobOutput | BullhornJobOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsJobOutput | UnifiedAtsJobOutput[]> {
    if (!Array.isArray(source)) return this.mapSingle(source);
    return source.map((j) => this.mapSingle(j));
  }

  private mapSingle(job: BullhornJobOutput): UnifiedAtsJobOutput {
    return {
      remote_id: String(job.id),
      remote_data: job,
      field_mappings: {},
      name: job.title ?? null,
      description: job.description || job.publicDescription || null,
      code: job.externalID ?? null,
      status: jobStatus(job),
      type: 'REQUISITION',
      confidential: null,
      // The client company and contact, owner and address stay in remote_data:
      // Panora's ATS model has no client, and managers/recruiters are Panora user ids.
      departments: [],
      offices: [],
      managers: [],
      recruiters: [],
      remote_created_at: bullhornDate(job.dateAdded),
      remote_updated_at: bullhornDate(job.dateLastModified),
    };
  }
}
