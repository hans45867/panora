import { MappersRegistry } from '@@core/@core-services/registries/mappers.registry';
import { Utils } from '@ats/@lib/@utils';
import { IJobMapper } from '@ats/job/types';
import {
  UnifiedAtsJobInput,
  UnifiedAtsJobOutput,
} from '@ats/job/types/model.unified';
import { Injectable } from '@nestjs/common';
import { GreenhouseJobInput, GreenhouseJobOutput } from './types';

@Injectable()
export class GreenhouseJobMapper implements IJobMapper {
  constructor(private mappersRegistry: MappersRegistry, private utils: Utils) {
    this.mappersRegistry.registerService('ats', 'job', 'greenhouse', this);
  }

  async desunify(
    source: UnifiedAtsJobInput,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<GreenhouseJobInput> {
    throw new Error('Creating jobs is not supported for Greenhouse');
  }

  async unify(
    source: GreenhouseJobOutput | GreenhouseJobOutput[],
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsJobOutput | UnifiedAtsJobOutput[]> {
    if (!Array.isArray(source)) {
      return this.mapSingle(source, connectionId, customFieldMappings);
    }
    return Promise.all(
      source.map((j) => this.mapSingle(j, connectionId, customFieldMappings)),
    );
  }

  private async mapSingle(
    job: GreenhouseJobOutput,
    connectionId: string,
    customFieldMappings?: {
      slug: string;
      remote_id: string;
    }[],
  ): Promise<UnifiedAtsJobOutput> {
    const field_mappings: Record<string, any> = {};
    for (const mapping of customFieldMappings || []) {
      const cf = job.custom_fields?.[mapping.remote_id];
      if (cf !== undefined) field_mappings[mapping.slug] = cf?.value ?? cf;
    }
    // Departments/offices are stored as Panora UUIDs; they resolve only if those
    // objects were synced. Greenhouse ids always stay available in remote_data.
    const departments: string[] = [];
    if (job.department_id != null) {
      const d = await this.utils.getDepartmentUuidFromRemoteId(
        String(job.department_id),
        connectionId,
      );
      if (d) departments.push(d);
    }
    const offices: string[] = [];
    for (const officeId of job.office_ids || []) {
      const o = await this.utils.getOfficeUuidFromRemoteId(
        String(officeId),
        connectionId,
      );
      if (o) offices.push(o);
    }
    return {
      remote_id: String(job.id),
      remote_data: job,
      field_mappings,
      name: job.name ?? null,
      description: job.notes ?? null,
      code: job.requisition_id ?? null,
      status: job.status ? job.status.toUpperCase() : null,
      type: job.is_template ? 'PROFILE' : 'REQUISITION',
      confidential: job.confidential ?? null,
      departments,
      offices,
      managers: [],
      recruiters: [],
      remote_created_at: job.created_at ?? null,
      remote_updated_at: job.updated_at ?? null,
    };
  }
}
